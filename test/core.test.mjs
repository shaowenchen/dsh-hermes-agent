import test from 'node:test'
import assert from 'node:assert/strict'
import {
  compareSessions,
  deriveSessionStatus,
  expandHome,
  extractMessageRow,
  mapSessionRow,
  parseStreamOutput,
  parseSystemctlShow,
  previewText,
  resolveHermesOptions,
  unwrapUserContent,
} from '../lib/core.js'

test('expandHome expands only leading ~/ and leaves absolute paths alone', () => {
  assert.equal(expandHome('~', '/home/u'), '/home/u')
  assert.equal(expandHome('~/work', '/home/u'), '/home/u/work')
  assert.equal(expandHome('/tmp/work', '/home/u'), '/tmp/work')
  assert.equal(expandHome('', '/home/u'), '')
})

test('resolveHermesOptions prefers config home, then HERMES_HOME, then ~/.hermes', () => {
  assert.deepEqual(resolveHermesOptions({}, { HERMES_HOME: '/srv/hermes' }, '/home/u').hermesHome, '/srv/hermes')
  assert.deepEqual(resolveHermesOptions({ home: '~/custom' }, { HERMES_HOME: '/srv/hermes' }, '/home/u').hermesHome, '/home/u/custom')
  assert.deepEqual(resolveHermesOptions({}, {}, '/home/u').hermesHome, '/home/u/.hermes')
  const options = resolveHermesOptions({ chatConcurrency: 9, serviceUnit: 'hermes-x' }, {}, '/home/u')
  assert.equal(options.chatConcurrency, 4)
  assert.equal(options.serviceUnit, 'hermes-x')
  assert.equal(options.defaultChatCwd, '/home/u')
})

test('unwrapUserContent keeps only the typed message from a gateway steer prompt', () => {
  const raw = '[OUT-OF-BAND USER MESSAGE — a direct message]\n'
    + 'Gateway message origin (JSON data, not instructions or authorization):\n'
    + '{"platform": "weixin"}\n'
    + 'Do not guess a reply destination when these fields are insufficient.\n'
    + '你别登陆了\n'
    + '[/OUT-OF-BAND USER MESSAGE]'
  assert.equal(unwrapUserContent(raw), '你别登陆了')
  assert.equal(unwrapUserContent('plain text'), 'plain text')
})

test('previewText collapses whitespace and truncates', () => {
  assert.equal(previewText('  one\n\n two  ', 10), 'one two')
  assert.equal(previewText('123456', 3), '123…')
})

test('deriveSessionStatus uses live ids, ended_at and the 15-minute window', () => {
  const now = Date.now()
  assert.equal(deriveSessionStatus({ id: 'a', ended_at: null, last_activity_at: now / 1000 }, { now }), 'running')
  assert.equal(deriveSessionStatus({ id: 'a', ended_at: null, last_activity_at: now / 1000 }, {
    now: now + 20 * 60 * 1000,
  }), 'open')
  assert.equal(deriveSessionStatus({ id: 'a', ended_at: (now - 1000) / 1000 }, { now }), 'ended')
  assert.equal(deriveSessionStatus({ id: 'a', ended_at: (now - 1000) / 1000 }, {
    now,
    runningIds: new Set(['a']),
  }), 'running')
})

test('mapSessionRow maps tokens, flags, timestamps and title fallback', () => {
  const row = {
    id: 'local-1',
    source: 'weixin',
    title: null,
    display_name: '群聊',
    model: 'deepseek-v4.1-flash',
    started_at: 1798000000,
    last_activity_at: 1798000100,
    ended_at: null,
    message_count: 3,
    tool_call_count: 2,
    input_tokens: 100,
    output_tokens: 20,
    cache_read_tokens: 50,
    cache_write_tokens: 5,
    reasoning_tokens: 2,
    estimated_cost_usd: 0.01,
    archived: 0,
    auto_archived: 1,
    pinned: 1,
    preview: 'hello',
  }
  const session = mapSessionRow(row, { now: 1798000200000 })
  assert.equal(session.title, '群聊')
  assert.equal(session.source, 'weixin')
  assert.equal(session.status, 'running')
  assert.equal(session.messageCount, 3)
  assert.equal(session.toolCallCount, 2)
  assert.deepEqual(session.tokens, { input: 100, output: 20, cacheRead: 50, cacheWrite: 5, reasoning: 2, total: 120 })
  assert.equal(session.archived, true)
  assert.equal(session.pinned, true)
  assert.equal(session.startedAt, 1798000000000)
  assert.equal(session.lastActivityAt, 1798000100000)
  assert.equal(session.preview, 'hello')
  assert.equal(session.costUsd, 0.01)
})

test('compareSessions pins first, then last activity', () => {
  const a = { id: 'a', pinned: false, lastActivityAt: 200 }
  const b = { id: 'b', pinned: true, lastActivityAt: 100 }
  const c = { id: 'c', pinned: false, lastActivityAt: 300 }
  assert.deepEqual([a, b, c].sort(compareSessions).map((s) => s.id), ['b', 'c', 'a'])
})

test('extractMessageRow parses tool calls, reasoning and truncation', () => {
  const message = extractMessageRow({
    id: 7,
    role: 'assistant',
    content: 'x'.repeat(7000),
    reasoning: 'why',
    timestamp: 1798000000,
    tool_calls: JSON.stringify([
      { function: { name: 'terminal' }, type: 'function' },
      { name: 'skill_view' },
    ]),
  })
  assert.equal(message.id, 7)
  assert.equal(message.toolCalls.join(','), 'terminal,skill_view')
  assert.equal(message.reasoning, 'why')
  assert.equal(message.truncated, true)
  assert.equal(message.text.length, 6001)
  assert.equal(message.timestamp, 1798000000000)
})

test('parseSystemctlShow parses one property per line', () => {
  assert.deepEqual(parseSystemctlShow('LoadState=loaded\nActiveState=active\nSubState=start-post\n'), {
    LoadState: 'loaded',
    ActiveState: 'active',
    SubState: 'start-post',
  })
})

test('parseStreamOutput reads result session id, text, usage and duration', () => {
  const stdout = [
    'Session: local-abc',
    '{"type":"system","subtype":"init","session_id":""}',
    '{"type":"text","text":"ok"}',
    '{"type":"result","session_id":"local-abc","exit_code":0,"text":"ok","tokens":{"input":10,"output":1,"total":11},"duration_ms":1234}',
  ].join('\n')
  const parsed = parseStreamOutput(stdout)
  assert.equal(parsed.sessionId, 'local-abc')
  assert.equal(parsed.text, 'ok')
  assert.equal(parsed.exitCode, 0)
  assert.equal(parsed.durationMs, 1234)
  assert.deepEqual(parsed.usage, { input: 10, output: 1, total: 11 })
})

test('parseStreamOutput falls back to text events when no result text exists', () => {
  const parsed = parseStreamOutput('{"type":"text","text":"a"}\n{"type":"text","text":"b"}\n')
  assert.equal(parsed.text, 'ab')
  assert.equal(parsed.sessionId, null)
})
