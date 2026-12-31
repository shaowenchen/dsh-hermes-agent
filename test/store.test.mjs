import test from 'node:test'
import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createHermesStore } from '../lib/store.js'

function createHermesDb(path) {
  const db = new DatabaseSync(path)
  db.exec(`
    CREATE TABLE sessions (
      id TEXT PRIMARY KEY,
      created_source TEXT,
      source TEXT,
      chat_type TEXT,
      display_name TEXT,
      model TEXT,
      billing_provider TEXT,
      cwd TEXT,
      parent_session_id TEXT,
      started_at REAL,
      last_activity_at REAL,
      ended_at REAL,
      end_reason TEXT,
      message_count INTEGER,
      tool_call_count INTEGER,
      api_call_count INTEGER,
      input_tokens INTEGER,
      output_tokens INTEGER,
      cache_read_tokens INTEGER,
      cache_write_tokens INTEGER,
      reasoning_tokens INTEGER,
      estimated_cost_usd REAL,
      actual_cost_usd REAL,
      title TEXT,
      archived INTEGER DEFAULT 0,
      auto_archived INTEGER DEFAULT 0,
      pinned INTEGER DEFAULT 0,
      hidden INTEGER DEFAULT 0,
      profile_name TEXT
    );
    CREATE TABLE messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT,
      role TEXT,
      content TEXT,
      tool_name TEXT,
      tool_calls TEXT,
      reasoning TEXT,
      timestamp REAL,
      active INTEGER DEFAULT 1,
      display_kind TEXT,
      finish_reason TEXT
    );
    CREATE TABLE session_turn_leases (
      conversation_id TEXT PRIMARY KEY,
      holder TEXT,
      acquired_at REAL,
      expires_at REAL
    );
  `)
  const now = Date.now() / 1000
  const insertSession = db.prepare(`
    INSERT INTO sessions (id, source, chat_type, display_name, model, billing_provider, cwd,
      started_at, last_activity_at, ended_at, end_reason, message_count, tool_call_count,
      api_call_count, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens,
      reasoning_tokens, estimated_cost_usd, actual_cost_usd, title, archived, auto_archived,
      pinned, hidden, profile_name)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  insertSession.run('s1', 'weixin', 'dm', 'Alice', 'm1', 'p1', '/tmp/s1', now - 3600, now - 60, null, null,
    5, 3, 2, 100, 20, 50, 5, 2, 0.01, 0, 'Alpha', 0, 0, 1, 0, null)
  insertSession.run('s2', 'cron', 'dm', null, 'm2', null, '/tmp/s2', now - 7200, now - 7200, null, null,
    2, 0, 1, 10, 5, 0, 0, 0, null, 0.02, 'Beta', 0, 0, 0, 0, null)
  insertSession.run('s3', 'local', 'dm', null, 'm1', null, '/tmp/s3', now - 9000, now - 5000, now - 4000, 'cli_close',
    1, 0, 0, 1, 1, 0, 0, 0, null, 0, 'Gamma', 1, 0, 0, 0, null)
  insertSession.run('s4', 'cron', 'dm', null, 'm2', null, null, now - 1000, now - 1000, now - 900, 'cron_complete',
    1, 0, 0, 1, 1, 0, 0, 0, null, 0, 'Hidden', 0, 0, 0, 1, null)
  insertSession.run('s5', 'local', 'dm', null, 'm1', null, '/tmp/s5', now - 14400, now - 10800, null, null,
    1, 0, 0, 1, 1, 0, 0, 0, null, 0, 'Open old', 0, 0, 0, 0, null)

  const insertMessage = db.prepare(`
    INSERT INTO messages (session_id, role, content, tool_name, tool_calls, reasoning, timestamp, active, display_kind)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
  `)
  insertMessage.run('s1', 'user', 'hello', null, null, null, now - 60, null)
  insertMessage.run('s1', 'assistant', '', null,
    JSON.stringify([{ type: 'function', function: { name: 'terminal' } }]), null, now - 59, null)
  insertMessage.run('s1', 'tool', 'tool out', 'terminal', null, null, now - 58, null)
  insertMessage.run('s1', 'assistant', 'hidden', null, null, 'hidden thought', now - 57, 'hidden')
  insertMessage.run('s1', 'user', 'second', null, null, null, now - 56, 'steer')
  insertMessage.run('s3', 'user', 'old message', null, null, null, now - 5000, null)
  db.prepare('INSERT INTO session_turn_leases (conversation_id, holder, acquired_at, expires_at) VALUES (?, ?, ?, ?)')
    .run('s2', 'test', now - 10, now + 300)
  db.close()
}

async function writeScript(path, body) {
  await writeFile(path, `#!/usr/bin/env node\nconst { appendFileSync, readFileSync } = require('node:fs')\n${body}\n`, { mode: 0o700 })
  await chmod(path, 0o700)
}

async function waitForJob(store, id, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const job = store.getJob(id)
    if (['succeeded', 'failed', 'cancelled'].includes(job.status)) return job
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error(`job ${id} did not finish`)
}

test('store reads a Hermes DB, controls the gateway and runs chat jobs', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-hermes-store-'))
  const hermesHome = join(root, 'hermes')
  const binDir = join(root, 'bin')
  await mkdir(hermesHome, { recursive: true })
  await mkdir(binDir, { recursive: true })
  const logPath = join(root, 'calls.log')
  const dbPath = join(hermesHome, 'state.db')
  createHermesDb(dbPath)
  await writeFile(join(hermesHome, 'gateway_state.json'), JSON.stringify({
    pid: process.pid,
    gateway_state: 'running',
    active_agents: 2,
    code_version: '0.0.0-test',
    updated_at: new Date().toISOString(),
    platforms: { weixin: { state: 'connected', error_message: null } },
  }))

  const fakeHermes = join(binDir, 'hermes')
  await writeScript(fakeHermes, `
const LOG = ${JSON.stringify(logPath)}
const args = process.argv.slice(2)
appendFileSync(LOG, JSON.stringify({ exe: 'hermes', args, cwd: process.cwd() }) + '\\n')
if (args[0] === 'sessions') {
  if (args[1] === 'delete' && args.includes('missing')) { console.error('session not found'); process.exit(1) }
  console.log('done')
  process.exit(0)
}
if (args[0] === 'chat') {
  const qi = args.indexOf('--query-file')
  const text = readFileSync(args[qi + 1], 'utf8')
  const ri = args.indexOf('--resume')
  const sid = ri >= 0 ? args[ri + 1] : 'local-fake-new'
  console.log(JSON.stringify({ type: 'system', subtype: 'init', session_id: '' }))
  console.log(JSON.stringify({ type: 'text', text: 'ok:' + text.trim() }))
  console.log(JSON.stringify({ type: 'tool_use', name: 'terminal' }))
  console.log(JSON.stringify({ type: 'tool_result' }))
  setTimeout(() => {
    console.log(JSON.stringify({ type: 'result', session_id: sid, exit_code: 0, text: 'ok:' + text.trim(), tokens: { input: 4, output: 2, total: 6 }, duration_ms: 9 }))
  }, 250)
  return
}
console.error('unexpected hermes args: ' + args.join(' '))
process.exit(2)
`)

  const fakeSystemctl = join(binDir, 'systemctl')
  await writeScript(fakeSystemctl, `
const LOG = ${JSON.stringify(logPath)}
const args = process.argv.slice(2)
appendFileSync(LOG, JSON.stringify({ exe: 'systemctl', args }) + '\\n')
if (args.includes('show')) {
  console.log('LoadState=loaded')
  console.log('ActiveState=active')
  console.log('SubState=running')
  console.log('MainPID=' + process.pid)
  console.log('MemoryCurrent=1048576')
  console.log('ActiveEnterTimestamp=now')
  console.log('ExecMainStatus=0')
}
process.exit(0)
`)

  const oldPath = process.env.PATH
  process.env.PATH = `${binDir}:${oldPath ?? ''}`
  const store = createHermesStore({ logger: { warn() {} } }, {
    home: hermesHome,
    binary: fakeHermes,
    serviceUnit: 'hermes-test',
    defaultChatCwd: root,
    chatConcurrency: 1,
  })
  try {
    const snapshot = await store.snapshot({ limit: 10, archived: 'exclude' })
    assert.equal(snapshot.error, null)
    assert.equal(snapshot.home, hermesHome)
    assert.equal(snapshot.gateway.provider, 'systemd')
    assert.equal(snapshot.gateway.state, 'running')
    assert.equal(snapshot.gateway.platforms[0].name, 'weixin')
    assert.equal(snapshot.gateway.activeAgents, 2)
    assert.equal(snapshot.overview.totalSessions, 4)
    assert.equal(snapshot.overview.hiddenSessions, 1)
    assert.equal(snapshot.overview.archivedSessions, 1)
    assert.equal(snapshot.overview.runningSessions, 1)
    assert.equal(snapshot.overview.openSessions, 2)
    assert.equal(snapshot.overview.endedSessions, 1)
    assert.equal(snapshot.overview.totalMessages, 9)
    assert.equal(snapshot.overview.totalToolCalls, 3)
    assert.equal(snapshot.overview.tokens.total, 139)
    assert.deepEqual(snapshot.sessions.map((session) => session.id), ['s1', 's2', 's5'])
    assert.equal(snapshot.sessions[0].title, 'Alpha')
    assert.equal(snapshot.sessions[0].pinned, true)
    assert.equal(snapshot.sessions[0].preview, 'hello')
    assert.equal(snapshot.sessions[0].status, 'open')
    assert.equal(snapshot.sessions[1].status, 'running')
    assert.equal(snapshot.sessions[2].status, 'open')

    const includeArchived = await store.snapshot({ archived: 'include' })
    assert.deepEqual(includeArchived.sessions.map((session) => session.id), ['s1', 's3', 's2', 's5'])
    const onlyArchived = await store.snapshot({ archived: 'only' })
    assert.deepEqual(onlyArchived.sessions.map((session) => session.id), ['s3'])
    const searched = await store.snapshot({ query: 'beta' })
    assert.deepEqual(searched.sessions.map((session) => session.id), ['s2'])
    const ended = await store.snapshot({ status: 'ended', archived: 'include' })
    assert.deepEqual(ended.sessions.map((session) => session.id), ['s3'])
    const limited = await store.snapshot({ limit: 2 })
    assert.equal(limited.sessions.length, 2)
    assert.equal(limited.listInfo.total, 3)
    assert.equal(limited.listInfo.hasMore, true)

    const detail = store.getSession('s1', { limit: 2 })
    assert.equal(detail.session.id, 's1')
    assert.equal(detail.hasMore, true)
    assert.deepEqual(detail.messages.map((message) => message.id), [3, 5])
    assert.equal(detail.messages[0].role, 'tool')
    assert.equal(detail.messages[0].toolName, 'terminal')
    assert.equal(detail.messages[1].text, 'second')
    const earlier = store.getSession('s1', { limit: 2, before: 3 })
    assert.deepEqual(earlier.messages.map((message) => message.id), [1, 2])
    assert.equal(earlier.messages[1].toolCalls[0], 'terminal')
    assert.equal(earlier.hasMore, false)
    assert.equal(detail.messages.some((message) => message.text === 'hidden'), false)

    const renamed = await store.renameSession('s1', 'New title')
    assert.equal(renamed.title, 'New title')
    const pinned = await store.pinSession('s1', false)
    assert.equal(pinned.pinned, false)
    const archived = await store.archiveSession('s1', true)
    assert.equal(archived.archived, true)
    const archivedList = await store.snapshot({ archived: 'include' })
    assert.equal(archivedList.sessions.find((session) => session.id === 's1').archived, true)
    const restored = await store.archiveSession('s1', false)
    assert.equal(restored.archived, false)
    const restoredList = await store.snapshot({ archived: 'include' })
    assert.equal(restoredList.sessions.find((session) => session.id === 's1').archived, false)
    await store.deleteSession('s1')
    const batchDeleted = await store.deleteSessions(['s4', 's4', 'missing'])
    assert.deepEqual(batchDeleted.ids, ['s4', 'missing'])
    assert.deepEqual(batchDeleted.deleted.map((entry) => entry.id), ['s4'])
    assert.equal(batchDeleted.failed.length, 1)
    assert.equal(batchDeleted.failed[0].id, 'missing')
    await assert.rejects(() => store.deleteSessions([]), /at least one session id is required/)
    await assert.rejects(() => store.deleteSessions(['']), /each session id must be a non-empty string/)

    const gateway = await store.gatewayAction('restart')
    assert.equal(gateway.provider, 'systemd')
    assert.equal(gateway.action, 'restart')

    const newJob = await store.sendMessage({ message: 'hello hermes', cwd: root })
    assert.equal(newJob.kind, 'chat')
    let streaming = null
    const streamingDeadline = Date.now() + 5000
    while (Date.now() < streamingDeadline) {
      const observed = store.getJob(newJob.id)
      if (observed.partialText) {
        streaming = observed
        break
      }
      if (['succeeded', 'failed', 'cancelled'].includes(observed.status)) break
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    assert.equal(streaming?.partialText, 'ok:hello hermes')
    assert.equal(streaming?.status, 'running')
    assert.equal(streaming?.tools?.[0]?.name, 'terminal')
    const newDone = await waitForJob(store, newJob.id)
    assert.equal(newDone.status, 'succeeded')
    assert.equal(newDone.resultSessionId, 'local-fake-new')
    assert.equal(newDone.output, 'ok:hello hermes')
    assert.equal(newDone.partialText, 'ok:hello hermes')
    assert.equal(newDone.activity, null)
    assert.equal(newDone.tools[0].done, true)
    assert.equal(newDone.exitCode, 0)
    assert.equal(newDone.usage.total, 6)
    assert.equal(newDone.durationMs, 9)

    const resumeJob = await store.sendMessage({ sessionId: 's1', message: 'resume this' })
    const resumeDone = await waitForJob(store, resumeJob.id)
    assert.equal(resumeDone.status, 'succeeded')
    assert.equal(resumeDone.resultSessionId, 's1')
    assert.equal(resumeDone.output, 'ok:resume this')

    await assert.rejects(
      () => store.sendMessage({ sessionId: 's2', message: 'continue cron session' }),
      /cron sessions are read-only/,
    )

    const calls = (await readFile(logPath, 'utf8')).trim().split('\n').map((line) => JSON.parse(line))
    const hermesCalls = calls.filter((call) => call.exe === 'hermes')
    assert.ok(hermesCalls.some((call) => call.args[0] === 'sessions' && call.args[1] === 'rename'))
    assert.ok(hermesCalls.some((call) => call.args[0] === 'sessions' && call.args[1] === 'unpin'))
    assert.ok(hermesCalls.some((call) => call.args[0] === 'sessions' && call.args[1] === 'delete'))
    const chatCalls = hermesCalls.filter((call) => call.args[0] === 'chat')
    assert.equal(chatCalls.length, 2)
    assert.ok(chatCalls.every((call) => call.args.includes('--query-file')))
    assert.ok(chatCalls.every((call) => !call.args.join(' ').includes('hello hermes')))
    assert.ok(chatCalls.some((call) => call.args.includes('--resume') && call.args.includes('s1')))
    const systemctlCalls = calls.filter((call) => call.exe === 'systemctl')
    assert.ok(systemctlCalls.some((call) => call.args.includes('restart')))
  } finally {
    store.dispose()
    process.env.PATH = oldPath
  }
})
