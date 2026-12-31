/**
 * dsh-hermes-agent — Host store.
 *
 * Reads the Hermes SQLite session store (read-only), inspects and controls the
 * systemd user gateway, and runs asynchronous `hermes chat` jobs from the
 * panel. No function here modifies `state.db` directly: renames, pins and
 * deletes go through the Hermes CLI so Hermes' own consistency checks run.
 */

import { spawn, execFile } from 'node:child_process'
import { access, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { constants as fsConstants } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  compareSessions,
  deriveSessionStatus,
  expandHome,
  extractMessageRow,
  isArchived,
  mapSessionRow,
  parseSystemctlShow,
  previewText,
  resolveHermesOptions,
  toMs,
  toNumber,
} from './core.js'

const GATEWAY_CACHE_MS = 1200
const MAX_LIST_SCAN = 2000
const MAX_MESSAGE_LIMIT = 200
const MAX_JOB_OUTPUT = 40000
const MAX_STREAM_TEXT = 40000
const MAX_STREAM_LINE = 1_000_000
const MAX_STDERR = 64_000
const MAX_CHAT_MESSAGE = 50_000
const MAX_JOB_HISTORY = 30

function runCommand(file, args, { timeout = 15_000, cwd, env } = {}) {
  return new Promise((resolve) => {
    execFile(file, args, {
      timeout,
      cwd,
      env,
      encoding: 'utf8',
      maxBuffer: 4 * 1024 * 1024,
    }, (error, stdout, stderr) => {
      resolve({
        ok: !error,
        code: error && typeof error.code === 'number' ? error.code : error ? error.code ?? 1 : 0,
        stdout: String(stdout ?? ''),
        stderr: String(stderr ?? ''),
        error: error ? (error.code === 'ENOENT' ? `${file}: not found` : error.message) : null,
      })
    })
  })
}

async function readJsonFile(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch {
    return null
  }
}

async function isExecutable(path) {
  try {
    await access(path, fsConstants.X_OK)
    return true
  } catch {
    return false
  }
}

function pidAlive(pid) {
  const number = Number(pid)
  if (!Number.isInteger(number) || number <= 0) return false
  try {
    process.kill(number, 0)
    return true
  } catch (error) {
    return error?.code === 'EPERM'
  }
}

function isoToMs(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return toMs(value)
  if (typeof value === 'string' && value) {
    const parsed = Date.parse(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function trimOutput(text, limit = 4000) {
  const value = String(text ?? '').trim()
  return value.length > limit ? `${value.slice(0, limit)}…` : value
}

function mapServiceState(activeState, subState) {
  switch (activeState) {
    case 'active':
      return subState && subState.startsWith('start-') ? 'starting' : 'running'
    case 'activating':
      return 'starting'
    case 'deactivating':
      return 'stopping'
    case 'failed':
      return 'failed'
    case 'inactive':
      return 'stopped'
    case 'maintenance':
      return 'stopped'
    default:
      return activeState ? 'unknown' : 'unknown'
  }
}

function publicJob(job) {
  return {
    id: job.id,
    kind: job.kind,
    status: job.status,
    sessionId: job.sessionId,
    resultSessionId: job.resultSessionId,
    messagePreview: job.messagePreview,
    queuedAt: job.queuedAt,
    startedAt: job.startedAt,
    endedAt: job.endedAt,
    exitCode: job.exitCode,
    error: job.error,
    output: job.output,
    partialText: job.partialText || '',
    activity: job.activity || null,
    tools: Array.isArray(job.toolEvents)
      ? job.toolEvents.slice(-24).map((tool) => ({ name: tool.name, done: Boolean(tool.done) }))
      : [],
    durationMs: job.durationMs,
    usage: job.usage,
  }
}

export function createHermesStore(ctx, config) {
  const options = resolveHermesOptions(config)
  let binaryPromise = null
  let gatewayCache = null
  let disposed = false
  let pumping = false
  let activeChats = 0
  let jobSeq = 0
  const jobs = new Map()
  const queue = []

  async function findOnPath(name) {
    const pathValue = process.env.PATH || ''
    for (const dir of pathValue.split(delimiter)) {
      if (!dir) continue
      const candidate = join(dir, name)
      if (await isExecutable(candidate)) return candidate
    }
    return null
  }

  async function resolveBinary() {
    if (!binaryPromise) {
      binaryPromise = (async () => {
        for (const candidate of options.binaryCandidates) {
          if (await isExecutable(candidate)) return candidate
        }
        if (options.configuredBinary) return null
        return await findOnPath('hermes')
      })()
    }
    return binaryPromise
  }

  function childEnv(binary) {
    const env = { ...process.env }
    env.HERMES_HOME = options.hermesHome
    delete env.HERMES_SUPERVISED_CHILD
    const pathKey = Object.keys(env).find((key) => key.toLowerCase() === 'path') || 'PATH'
    const prepend = [
      binary ? dirname(binary) : '',
      join(options.home, '.local', 'bin'),
      join(options.hermesHome, 'bin'),
    ].filter(Boolean)
    env[pathKey] = `${prepend.join(delimiter)}${delimiter}${env[pathKey] ?? ''}`
    return env
  }

  async function systemdService() {
    const result = await runCommand('systemctl', [
      '--user', 'show', options.serviceUnit,
      '--property=LoadState,ActiveState,SubState,MainPID,MemoryCurrent,ActiveEnterTimestamp,ExecMainStatus',
    ], { timeout: 3000 })
    if (!result.ok) return null
    const values = parseSystemctlShow(result.stdout)
    if (values.LoadState !== 'loaded') return null
    return values
  }

  function normalizePlatforms(state) {
    const platforms = state && state.platforms && typeof state.platforms === 'object' ? state.platforms : {}
    return Object.entries(platforms).map(([name, value]) => ({
      name,
      state: typeof value?.state === 'string' ? value.state : 'unknown',
      error: value?.error_message ?? value?.error_code ?? null,
      updatedAt: isoToMs(value?.updated_at),
      retryingSince: isoToMs(value?.retrying_since),
      needsAttention: Boolean(value?.needs_attention),
    }))
  }

  async function getGatewayStatus({ fresh = false } = {}) {
    if (!fresh && gatewayCache && Date.now() - gatewayCache.at < GATEWAY_CACHE_MS) {
      return gatewayCache.value
    }
    let error = null
    const service = await systemdService()
    const stateFile = await readJsonFile(options.gatewayStateFile)
    const platforms = normalizePlatforms(stateFile)
    const binary = await resolveBinary()
    let provider = 'none'
    let stateName = 'unknown'
    let activeState = null
    let subState = null
    let pid = null
    let memoryBytes = null
    let since = null
    let execMainStatus = null

    if (service) {
      provider = 'systemd'
      activeState = service.ActiveState || null
      subState = service.SubState || null
      pid = Number(service.MainPID) > 0 ? Number(service.MainPID) : null
      memoryBytes = Number(service.MemoryCurrent)
      if (!Number.isFinite(memoryBytes) || memoryBytes <= 0 || memoryBytes > Number.MAX_SAFE_INTEGER) {
        memoryBytes = null
      }
      since = service.ActiveEnterTimestamp || null
      execMainStatus = service.ExecMainStatus === undefined ? null : Number(service.ExecMainStatus)
      stateName = mapServiceState(activeState, subState)
    } else if (stateFile) {
      provider = 'state-file'
      const filePid = Number(stateFile.pid)
      pid = Number.isInteger(filePid) && filePid > 0 ? filePid : null
      const alive = pidAlive(pid)
      if (stateFile.gateway_state === 'running') stateName = alive || !pid ? 'running' : 'stopped'
      else if (typeof stateFile.gateway_state === 'string' && stateFile.gateway_state) stateName = stateFile.gateway_state
      since = isoToMs(stateFile.updated_at)
      if (!alive) pid = null
    }

    if (stateName === 'running' && platforms.some((platform) => platform.state !== 'connected' && platform.state !== 'ready' && platform.state !== 'ok')) {
      stateName = 'degraded'
    }

    const value = {
      provider,
      state: stateName,
      activeState,
      subState,
      pid,
      memoryBytes,
      since,
      execMainStatus,
      platforms,
      activeAgents: toNumber(stateFile?.active_agents),
      version: stateFile?.code_version ?? null,
      codeSha: stateFile?.code_sha ?? null,
      exitReason: stateFile?.exit_reason ?? null,
      updatedAt: isoToMs(stateFile?.updated_at),
      serviceUnit: options.serviceUnit,
      home: options.hermesHome,
      binary: binary ?? null,
      controllable: Boolean(service || binary),
      error,
    }
    gatewayCache = { at: Date.now(), value }
    return value
  }

  async function gatewayAction(action) {
    if (!['start', 'stop', 'restart'].includes(action)) {
      throw new Error(`unsupported gateway action: ${action}`)
    }
    gatewayCache = null
    const service = await systemdService()
    if (service) {
      const result = await runCommand('systemctl', ['--user', '--no-block', action, options.serviceUnit], { timeout: 10_000 })
      if (!result.ok) throw new Error(result.error || result.stderr || `systemctl ${action} failed`)
      return { action, provider: 'systemd', accepted: true, output: trimOutput(result.stdout) }
    }
    const binary = await resolveBinary()
    if (!binary) throw new Error('Hermes CLI binary was not found')
    const result = await runCommand(binary, ['gateway', action], {
      timeout: 60_000,
      cwd: options.home,
      env: childEnv(binary),
    })
    if (!result.ok) throw new Error(trimOutput(result.stderr || result.error || `hermes gateway ${action} failed`))
    return { action, provider: 'cli', accepted: true, output: trimOutput(result.stdout) }
  }

  function openDb({ readOnly = true } = {}) {
    if (!existsSync(options.stateDb)) {
      const error = new Error(`Hermes state database not found: ${options.stateDb}`)
      error.code = 'HERMES_DB_MISSING'
      throw error
    }
    const db = new DatabaseSync(options.stateDb, { readOnly })
    try {
      db.exec('PRAGMA busy_timeout = 3000')
    } catch { /* older SQLite builds */ }
    return db
  }

  function withDb(fn, { readOnly = true } = {}) {
    const db = openDb({ readOnly })
    try {
      return fn(db)
    } finally {
      try { db.close() } catch { /* already closed */ }
    }
  }

  function tableColumns(db, table) {
    try {
      return new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((row) => row.name))
    } catch {
      return new Set()
    }
  }

  function collectRunningIds(db) {
    const ids = new Set()
    for (const job of jobs.values()) {
      if (job.status === 'running' && job.sessionId) ids.add(job.sessionId)
    }
    try {
      const rows = db.prepare('SELECT conversation_id FROM session_turn_leases WHERE expires_at > ?').all(Date.now() / 1000)
      for (const row of rows) {
        if (row.conversation_id) ids.add(String(row.conversation_id))
      }
    } catch { /* leases are absent on older stores */ }
    return ids
  }

  function readOverview(db, runningIds) {
    const rows = db.prepare('SELECT * FROM sessions').all()
    let total = 0
    let running = 0
    let open = 0
    let ended = 0
    let archived = 0
    let hidden = 0
    let messages = 0
    let toolCalls = 0
    let input = 0
    let output = 0
    let cacheRead = 0
    let cacheWrite = 0
    let costUsd = 0
    const sources = new Map()
    const models = new Map()
    for (const row of rows) {
      if (row.hidden) {
        hidden += 1
        continue
      }
      total += 1
      if (isArchived(row)) archived += 1
      const status = deriveSessionStatus(row, { now: Date.now(), runningIds })
      if (status === 'running') running += 1
      else if (status === 'open') open += 1
      else ended += 1
      messages += toNumber(row.message_count)
      toolCalls += toNumber(row.tool_call_count)
      const rowInput = toNumber(row.input_tokens)
      const rowOutput = toNumber(row.output_tokens)
      input += rowInput
      output += rowOutput
      cacheRead += toNumber(row.cache_read_tokens)
      cacheWrite += toNumber(row.cache_write_tokens)
      const rowActual = toNumber(row.actual_cost_usd)
      const rowEstimated = toNumber(row.estimated_cost_usd)
      costUsd += rowActual > 0 ? rowActual : rowEstimated

      const source = String(row.source || 'unknown')
      const sourceEntry = sources.get(source) ?? { source, sessions: 0, running: 0 }
      sourceEntry.sessions += 1
      if (status === 'running') sourceEntry.running += 1
      sources.set(source, sourceEntry)

      const model = row.model ? String(row.model) : null
      if (model) {
        const modelEntry = models.get(model) ?? { model, sessions: 0, input: 0, output: 0, total: 0 }
        modelEntry.sessions += 1
        modelEntry.input += rowInput
        modelEntry.output += rowOutput
        modelEntry.total += rowInput + rowOutput
        models.set(model, modelEntry)
      }
    }
    return {
      totalSessions: total,
      runningSessions: running,
      openSessions: open,
      endedSessions: ended,
      archivedSessions: archived,
      hiddenSessions: hidden,
      totalMessages: messages,
      totalToolCalls: toolCalls,
      tokens: { input, output, cacheRead, cacheWrite, total: input + output },
      costUsd: costUsd > 0 ? costUsd : null,
      sources: [...sources.values()].sort((a, b) => b.sessions - a.sessions || a.source.localeCompare(b.source)),
      models: [...models.values()].sort((a, b) => b.sessions - a.sessions || b.total - a.total).slice(0, 8),
    }
  }

  function sessionSelectSql(db) {
    const cols = tableColumns(db, 'sessions')
    const hasMessages = tableColumns(db, 'messages').has('session_id')
    const preview = hasMessages
      ? "(SELECT substr(m.content,1,600) FROM messages m WHERE m.session_id=s.id AND m.role='user' ORDER BY m.timestamp ASC LIMIT 1) AS preview"
      : 'NULL AS preview'
    const lastUserPreview = hasMessages
      ? "(SELECT substr(m.content,1,600) FROM messages m WHERE m.session_id=s.id AND m.role='user' ORDER BY m.timestamp DESC LIMIT 1) AS last_user_preview"
      : 'NULL AS last_user_preview'
    const order = cols.has('last_activity_at')
      ? 'ORDER BY COALESCE(s.last_activity_at, s.started_at) DESC'
      : 'ORDER BY s.started_at DESC'
    return `SELECT s.*, ${preview}, ${lastUserPreview} FROM sessions s ${order} LIMIT ${MAX_LIST_SCAN}`
  }

  function listSessionsFromDb(db, { query = '', source = 'all', status = 'all', archived = 'exclude', limit = 150 } = {}) {
    const runningIds = collectRunningIds(db)
    const rows = db.prepare(sessionSelectSql(db)).all()
    const needle = String(query ?? '').trim().toLowerCase()
    const wantedStatus = ['running', 'open', 'ended'].includes(status) ? status : 'all'
    const archivedMode = ['exclude', 'only', 'include'].includes(archived) ? archived : 'exclude'
    const sessions = []
    for (const row of rows) {
      if (row.hidden) continue
      const session = mapSessionRow(row, {
        now: Date.now(),
        runningIds,
        preview: row.preview,
        lastUserPreview: row.last_user_preview,
      })
      if (archivedMode === 'exclude' && session.archived) continue
      if (archivedMode === 'only' && !session.archived) continue
      if (source && source !== 'all' && session.source !== source) continue
      if (wantedStatus !== 'all' && session.status !== wantedStatus) continue
      if (needle) {
        const haystack = [
          session.id,
          session.title ?? '',
          session.displayName ?? '',
          session.source,
          session.model ?? '',
          session.cwd ?? '',
          session.preview,
          session.lastUserPreview,
        ].join('\n').toLowerCase()
        if (!haystack.includes(needle)) continue
      }
      sessions.push(session)
    }
    sessions.sort(compareSessions)
    const safeLimit = Math.min(MAX_MESSAGE_LIMIT * 10, Math.max(1, Math.trunc(Number(limit) || 150)))
    return {
      sessions: sessions.slice(0, safeLimit),
      total: sessions.length,
      hasMore: sessions.length > safeLimit,
      sourceLimited: rows.length >= MAX_LIST_SCAN,
    }
  }

  function readSessionDetail(db, id, { limit = 80, before = null } = {}) {
    const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id)
    if (!row) throw new Error(`Hermes session not found: ${id}`)
    const preview = db.prepare(
      "SELECT substr(content,1,600) AS preview FROM messages WHERE session_id=? AND role='user' ORDER BY timestamp ASC LIMIT 1",
    ).get(id)?.preview ?? null
    const lastUserPreview = db.prepare(
      "SELECT substr(content,1,600) AS preview FROM messages WHERE session_id=? AND role='user' ORDER BY timestamp DESC LIMIT 1",
    ).get(id)?.preview ?? null
    const runningIds = collectRunningIds(db)
    const session = mapSessionRow(row, { now: Date.now(), runningIds, preview, lastUserPreview })
    const safeLimit = Math.min(MAX_MESSAGE_LIMIT, Math.max(1, Math.trunc(Number(limit) || 80)))
    const beforeNumber = Number.isFinite(Number(before)) && Number(before) > 0 ? Number(before) : null
    const sql = beforeNumber === null
      ? `SELECT id, role, substr(content,1,6001) AS content, tool_name, tool_calls,
           substr(COALESCE(reasoning,''),1,2501) AS reasoning, timestamp, display_kind, finish_reason
         FROM messages WHERE session_id=? AND active=1 AND role IN ('user','assistant','tool')
         AND COALESCE(display_kind,'') <> 'hidden' ORDER BY id DESC LIMIT ?`
      : `SELECT id, role, substr(content,1,6001) AS content, tool_name, tool_calls,
           substr(COALESCE(reasoning,''),1,2501) AS reasoning, timestamp, display_kind, finish_reason
         FROM messages WHERE session_id=? AND active=1 AND role IN ('user','assistant','tool')
         AND COALESCE(display_kind,'') <> 'hidden' AND id < ? ORDER BY id DESC LIMIT ?`
    const params = beforeNumber === null ? [id, safeLimit + 1] : [id, beforeNumber, safeLimit + 1]
    const messageRows = db.prepare(sql).all(...params)
    const hasMore = messageRows.length > safeLimit
    if (hasMore) messageRows.length = safeLimit
    messageRows.reverse()
    return {
      session,
      messages: messageRows.map(extractMessageRow),
      hasMore,
    }
  }

  async function snapshot({ query, source, status, archived, limit } = {}) {
    const jobsView = listJobs()
    let sessions = []
    let overview = null
    let listInfo = { total: 0, hasMore: false, sourceLimited: false }
    let error = null
    try {
      withDb((db) => {
        const runningIds = collectRunningIds(db)
        overview = readOverview(db, runningIds)
        const list = listSessionsFromDb(db, { query, source, status, archived, limit })
        sessions = list.sessions
        listInfo = { total: list.total, hasMore: list.hasMore, sourceLimited: list.sourceLimited }
      })
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught)
    }
    const gateway = await getGatewayStatus()
    return {
      generatedAt: Date.now(),
      home: options.hermesHome,
      stateDb: options.stateDb,
      sessions,
      overview,
      listInfo,
      gateway,
      jobs: jobsView,
      error,
    }
  }

  function getSession(id, opts) {
    if (!id || typeof id !== 'string') throw new Error('session id is required')
    return withDb((db) => readSessionDetail(db, id, opts))
  }

  async function runHermes(args, { timeout = 30_000 } = {}) {
    const binary = await resolveBinary()
    if (!binary) throw new Error('Hermes CLI binary was not found; configure dsh-hermes-agent.binary or install Hermes')
    const result = await runCommand(binary, args, {
      timeout,
      cwd: options.home,
      env: childEnv(binary),
    })
    if (!result.ok) throw new Error(trimOutput(result.stderr || result.error || `hermes ${args[0]} failed`, 2000))
    return result
  }

  async function renameSession(id, title) {
    if (!id || typeof id !== 'string') throw new Error('session id is required')
    const clean = String(title ?? '').trim()
    if (!clean) throw new Error('title is required')
    if (clean.length > 200) throw new Error('title is too long (max 200 characters)')
    const result = await runHermes(['sessions', 'rename', id, clean])
    return { id, title: clean, output: trimOutput(result.stdout) }
  }

  async function pinSession(id, pinned) {
    if (!id || typeof id !== 'string') throw new Error('session id is required')
    const wantPinned = Boolean(pinned)
    const result = await runHermes(['sessions', wantPinned ? 'pin' : 'unpin', id])
    return { id, pinned: wantPinned, output: trimOutput(result.stdout) }
  }

  async function archiveSession(id, archived = true) {
    if (!id || typeof id !== 'string') throw new Error('session id is required')
    const wantArchived = archived !== false
    return withDb((db) => {
      const columns = tableColumns(db, 'sessions')
      const exists = db.prepare('SELECT id FROM sessions WHERE id = ?').get(id)
      if (!exists) throw new Error(`Hermes session not found: ${id}`)
      const extra = columns.has('auto_archived') ? ', auto_archived = 0' : ''
      // Mirror Hermes' set_session_archived: archive the whole compression lineage.
      const sql = `
        WITH RECURSIVE
          ancestors(id) AS (
            SELECT ?
            UNION
            SELECT parent.id
            FROM ancestors a
            JOIN sessions child ON child.id = a.id
            JOIN sessions parent ON parent.id = child.parent_session_id
            WHERE parent.end_reason = 'compression'
          ),
          descendants(id) AS (
            SELECT ?
            UNION
            SELECT child.id
            FROM descendants d
            JOIN sessions parent ON parent.id = d.id
            JOIN sessions child ON child.parent_session_id = parent.id
            WHERE parent.end_reason = 'compression'
          ),
          lineage(id) AS (
            SELECT id FROM ancestors
            UNION
            SELECT id FROM descendants
          )
        UPDATE sessions
        SET archived = ?${extra}
        WHERE id IN (SELECT id FROM lineage)`
      db.exec('BEGIN IMMEDIATE')
      try {
        const result = db.prepare(sql).run(id, id, wantArchived ? 1 : 0)
        db.exec('COMMIT')
        return { id, archived: wantArchived, updated: Number(result.changes ?? 0) }
      } catch (error) {
        try { db.exec('ROLLBACK') } catch { /* already rolled back */ }
        throw error
      }
    }, { readOnly: false })
  }

  async function deleteSession(id) {
    if (!id || typeof id !== 'string') throw new Error('session id is required')
    const result = await runHermes(['sessions', 'delete', '--yes', id], { timeout: 60_000 })
    return { id, output: trimOutput(result.stdout) }
  }

  async function deleteSessions(ids) {
    if (!Array.isArray(ids) || ids.length === 0) throw new Error('at least one session id is required')
    if (!ids.every((id) => typeof id === 'string' && id.trim())) {
      throw new Error('each session id must be a non-empty string')
    }
    const unique = [...new Set(ids.map((id) => id.trim()))]
    const deleted = []
    const failed = []
    for (const id of unique) {
      try {
        const result = await deleteSession(id)
        deleted.push({ id: result.id, output: result.output })
      } catch (error) {
        failed.push({ id, error: error instanceof Error ? error.message : String(error) })
      }
    }
    return { ids: unique, deleted, failed }
  }

  async function sessionRecord(id) {
    return withDb((db) => {
      return db.prepare('SELECT id, source FROM sessions WHERE id = ?').get(id) ?? null
    })
  }

  function pruneJobs() {
    const completed = [...jobs.values()]
      .filter((job) => job.endedAt && !['queued', 'running'].includes(job.status))
      .sort((a, b) => b.endedAt - a.endedAt)
    for (const job of completed.slice(MAX_JOB_HISTORY)) jobs.delete(job.id)
  }

  function listJobs() {
    return [...jobs.values()]
      .sort((a, b) => (b.startedAt ?? b.queuedAt) - (a.startedAt ?? a.queuedAt))
      .slice(0, MAX_JOB_HISTORY)
      .map(publicJob)
  }

  function getJob(id) {
    const job = jobs.get(id)
    if (!job) throw new Error(`Hermes job not found: ${id}`)
    return publicJob(job)
  }

  function pump() {
    if (pumping || disposed) return
    pumping = true
    try {
      while (!disposed && activeChats < options.chatConcurrency && queue.length > 0) {
        const id = queue.shift()
        const job = jobs.get(id)
        if (!job || job.status !== 'queued') continue
        activeChats += 1
        job.status = 'running'
        job.startedAt = Date.now()
        runChatJob(job)
          .catch((error) => {
            if (job.status === 'running' || job.status === 'queued') {
              job.status = job.cancelRequested ? 'cancelled' : 'failed'
              job.error = error instanceof Error ? error.message : String(error)
              job.endedAt = Date.now()
            }
          })
          .finally(() => {
            activeChats -= 1
            pump()
          })
      }
    } finally {
      pumping = false
    }
  }

  async function runChatJob(job) {
    const binary = await resolveBinary()
    if (!binary) throw new Error('Hermes CLI binary was not found')
    const tempDir = await mkdtemp(join(tmpdir(), 'dsh-hermes-'))
    let child = null
    try {
      const queryPath = join(tempDir, 'query.txt')
      await writeFile(queryPath, job._message, { mode: 0o600 })
      const args = ['chat', '--query-file', queryPath, '--format', 'stream-json', '--quiet']
      if (job.sessionId) args.push('--resume', job.sessionId)
      const cwd = job.sessionId ? options.home : job.cwd
      child = spawn(binary, args, {
        cwd,
        env: childEnv(binary),
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      job._child = child
      let lineBuffer = ''
      let stderr = ''
      let resultEvent = null
      const consumeLine = (line) => {
        const trimmed = line.trim()
        if (!trimmed.startsWith('{')) return
        let event
        try {
          event = JSON.parse(trimmed)
        } catch {
          return
        }
        if (event.type === 'system' && event.session_id) {
          job.resultSessionId = String(event.session_id)
        } else if (event.type === 'text' && typeof event.text === 'string') {
          if ((job.partialText || '').length < MAX_STREAM_TEXT) {
            const remaining = MAX_STREAM_TEXT - (job.partialText || '').length
            job.partialText = (job.partialText || '') + event.text.slice(0, remaining)
          }
        } else if (event.type === 'tool_use' && event.name) {
          job.activity = String(event.name)
          if (!Array.isArray(job.toolEvents)) job.toolEvents = []
          job.toolEvents.push({ name: String(event.name), done: false })
          if (job.toolEvents.length > 40) job.toolEvents.splice(0, job.toolEvents.length - 40)
        } else if (event.type === 'tool_result') {
          job.activity = null
          const pendingTool = [...(job.toolEvents || [])].reverse().find((tool) => !tool.done)
          if (pendingTool) pendingTool.done = true
        } else if (event.type === 'result') {
          resultEvent = event
          if (event.session_id) job.resultSessionId = String(event.session_id)
        }
      }
      child.stdout?.setEncoding('utf8')
      child.stderr?.setEncoding('utf8')
      child.stdout?.on('data', (chunk) => {
        lineBuffer += String(chunk)
        if (lineBuffer.length > MAX_STREAM_LINE) lineBuffer = lineBuffer.slice(-MAX_STREAM_LINE)
        let index = lineBuffer.indexOf('\n')
        while (index >= 0) {
          consumeLine(lineBuffer.slice(0, index))
          lineBuffer = lineBuffer.slice(index + 1)
          index = lineBuffer.indexOf('\n')
        }
      })
      child.stderr?.on('data', (chunk) => {
        if (stderr.length < MAX_STDERR) stderr += String(chunk).slice(0, MAX_STDERR - stderr.length)
      })
      const outcome = await new Promise((resolve) => {
        let settled = false
        const finish = (value) => {
          if (settled) return
          settled = true
          resolve(value)
        }
        child.on('error', (error) => finish({ error }))
        child.on('close', (code, signal) => finish({ code, signal }))
      })
      job._child = null
      if (lineBuffer.trim()) consumeLine(lineBuffer)
      job.resultSessionId = resultEvent?.session_id || job.resultSessionId || job.sessionId || null
      const finalText = typeof resultEvent?.text === 'string' ? resultEvent.text : job.partialText
      job.output = finalText ? finalText.slice(0, MAX_JOB_OUTPUT) : null
      job.usage = resultEvent?.tokens ?? null
      job.exitCode = outcome.error ? null : outcome.code ?? null
      job.durationMs = resultEvent?.duration_ms ?? (job.startedAt ? Date.now() - job.startedAt : null)
      job.activity = null
      for (const tool of job.toolEvents || []) tool.done = true
      if (job.cancelRequested) {
        job.status = 'cancelled'
        job.error = null
      } else if (outcome.error) {
        job.status = 'failed'
        job.error = outcome.error.message || String(outcome.error)
      } else if (outcome.code === 0) {
        job.status = 'succeeded'
        job.error = null
      } else {
        job.status = 'failed'
        job.error = firstErrorLine(stderr, { result: resultEvent }) || `hermes exited with code ${outcome.code ?? 'unknown'}`
      }
      job.endedAt = Date.now()
    } finally {
      if (job._child) {
        try { job._child.kill('SIGTERM') } catch { /* already gone */ }
        job._child = null
      }
      await rm(tempDir, { recursive: true, force: true }).catch(() => {})
      pruneJobs()
    }
  }

  function firstErrorLine(stderr, parsed) {
    const candidates = [
      parsed?.result?.error,
      parsed?.result?.message,
      ...String(stderr ?? '').split('\n').map((line) => line.trim()).filter(Boolean),
    ]
    const found = candidates.find((value) => typeof value === 'string' && value.trim())
    return found ? trimOutput(found, 2000) : null
  }

  async function sendMessage({ sessionId, message, cwd } = {}) {
    if (disposed) throw new Error('the Hermes plugin is shutting down')
    const text = String(message ?? '')
    if (!text.trim()) throw new Error('message is required')
    if (text.length > MAX_CHAT_MESSAGE) throw new Error(`message is too long (max ${MAX_CHAT_MESSAGE} characters)`)
    let requestedSessionId = null
    if (sessionId !== undefined && sessionId !== null && String(sessionId).trim()) {
      requestedSessionId = String(sessionId).trim()
      const record = await sessionRecord(requestedSessionId)
      if (!record) throw new Error(`Hermes session not found: ${requestedSessionId}`)
      if (String(record.source ?? '') === 'cron') {
        throw new Error('Hermes cron sessions are read-only here; start a new conversation instead')
      }
    }
    let workDir = options.defaultChatCwd
    if (!requestedSessionId && cwd !== undefined && cwd !== null && String(cwd).trim()) {
      workDir = expandHome(String(cwd).trim(), options.home)
    }
    if (!requestedSessionId) {
      if (!workDir) workDir = options.home
      const info = await stat(workDir).catch(() => null)
      if (!info || !info.isDirectory()) throw new Error(`working directory not found: ${workDir}`)
    }
    const binary = await resolveBinary()
    if (!binary) throw new Error('Hermes CLI binary was not found; configure dsh-hermes-agent.binary or install Hermes')
    const id = `dsh-hermes-${Date.now().toString(36)}-${++jobSeq}-${randomUUID().slice(0, 8)}`
    const job = {
      id,
      kind: 'chat',
      status: 'queued',
      sessionId: requestedSessionId,
      resultSessionId: null,
      messagePreview: previewText(text, 140),
      queuedAt: Date.now(),
      startedAt: null,
      endedAt: null,
      exitCode: null,
      error: null,
      output: null,
      durationMs: null,
      usage: null,
      partialText: '',
      activity: null,
      toolEvents: [],
      cwd: workDir,
      cancelRequested: false,
      _message: text,
      _child: null,
    }
    jobs.set(id, job)
    queue.push(id)
    pump()
    return publicJob(job)
  }

  function cancelJob(id) {
    const job = jobs.get(id)
    if (!job) throw new Error(`Hermes job not found: ${id}`)
    if (job.status === 'queued') {
      job.status = 'cancelled'
      job.endedAt = Date.now()
      const index = queue.indexOf(id)
      if (index >= 0) queue.splice(index, 1)
    } else if (job.status === 'running') {
      job.cancelRequested = true
      try { job._child?.kill('SIGTERM') } catch { /* already gone */ }
    } else {
      throw new Error(`job already ${job.status}`)
    }
    return publicJob(job)
  }

  function dispose() {
    if (disposed) return
    disposed = true
    for (const id of queue.splice(0)) {
      const job = jobs.get(id)
      if (job && job.status === 'queued') {
        job.status = 'cancelled'
        job.endedAt = Date.now()
      }
    }
    for (const job of jobs.values()) {
      if (job.status === 'running') {
        job.cancelRequested = true
        try { job._child?.kill('SIGTERM') } catch { /* already gone */ }
      }
    }
  }

  return {
    options,
    resolveBinary,
    getGatewayStatus,
    gatewayAction,
    getSession,
    snapshot,
    renameSession,
    pinSession,
    archiveSession,
    deleteSession,
    deleteSessions,
    sendMessage,
    cancelJob,
    getJob,
    listJobs,
    dispose,
  }
}
