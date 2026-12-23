/**
 * dsh-hermes-plugin — shared helpers.
 *
 * Pure functions used by the Host store, the offline CLI and the tests: option
 * resolution, Hermes session/message mapping and the `chat --format stream-json`
 * parser. Nothing here touches the network or a live database.
 */

import { homedir } from 'node:os'
import { join, isAbsolute } from 'node:path'

export const RUNNING_WINDOW_MS = 15 * 60 * 1000
export const MAX_MESSAGE_TEXT = 6000
export const MAX_REASONING_TEXT = 2500
export const MAX_PREVIEW_TEXT = 300

export function readSetting(config, key, fallback) {
  let value
  try {
    value = config?.[key]
  } catch {
    value = undefined
  }
  if (value === undefined || value === null || value === '') return fallback
  return value
}

export function expandHome(value, home = homedir()) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (trimmed === '~') return home
  if (trimmed.startsWith('~/')) return join(home, trimmed.slice(2))
  const normalized = trimmed.replace(/\\/g, '/')
  if (normalized.startsWith('~/')) return join(home, normalized.slice(2))
  return trimmed
}

/**
 * Resolve the Hermes home, CLI binary and control options from the plugin
 * config, `$HERMES_HOME` and the current user's home directory.
 */
export function resolveHermesOptions(config, env = process.env, home = homedir()) {
  const configuredHome = expandHome(readSetting(config, 'home', ''), home)
  const envHome = env.HERMES_HOME ? expandHome(env.HERMES_HOME, home) : ''
  const hermesHome = configuredHome || envHome || join(home, '.hermes')
  const configuredBinary = expandHome(readSetting(config, 'binary', ''), home)
  const configuredCwd = expandHome(readSetting(config, 'defaultChatCwd', ''), home)
  const serviceUnit = String(readSetting(config, 'serviceUnit', 'hermes-gateway')).trim() || 'hermes-gateway'
  const chatConcurrency = clampInt(readSetting(config, 'chatConcurrency', 1), 1, 4, 1)
  return {
    home,
    hermesHome,
    configuredBinary,
    binaryCandidates: [
      configuredBinary,
      join(hermesHome, 'hermes-agent', '.hermes', 'bin', 'hermes'),
      join(hermesHome, 'hermes-agent', 'hermes'),
      join(home, '.local', 'bin', 'hermes'),
    ].filter(Boolean),
    defaultChatCwd: configuredCwd || home,
    serviceUnit,
    chatConcurrency,
    stateDb: join(hermesHome, 'state.db'),
    gatewayStateFile: join(hermesHome, 'gateway_state.json'),
    sessionsDir: join(hermesHome, 'sessions'),
  }
}

function clampInt(value, min, max, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(number)))
}

export function toNumber(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

/** SQLite timestamps are seconds; the UI and JSON payloads use milliseconds. */
export function toMs(seconds) {
  if (seconds === null || seconds === undefined) return null
  const number = Number(seconds)
  if (!Number.isFinite(number) || number <= 0) return null
  return number > 1e12 ? number : number * 1000
}

export function cleanWhitespace(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

export function truncateText(value, max) {
  const text = String(value ?? '')
  if (text.length <= max) return { text, truncated: false }
  return { text: `${text.slice(0, max)}…`, truncated: true }
}

/**
 * Gateway "steer" prompts carry the source platform envelope around the actual
 * user text. Show only what the user typed.
 */
export function unwrapUserContent(value) {
  let text = String(value ?? '')
  if (!text.startsWith('[OUT-OF-BAND USER MESSAGE')) return text
  const closeMarker = '\n[/OUT-OF-BAND USER MESSAGE]'
  const close = text.lastIndexOf(closeMarker)
  if (close === -1) return text
  text = text.slice(text.indexOf('\n') + 1, close)
  const envelope = /^Gateway message origin[^\n]*\n[^\n]*\nDo not guess[^\n]*\n/
  text = text.replace(envelope, '')
  return text.trim() || String(value ?? '')
}

export function previewText(value, max = MAX_PREVIEW_TEXT) {
  const text = cleanWhitespace(unwrapUserContent(value))
  return truncateText(text, max).text
}

/** Derive the user-facing status from the session row and live leases/jobs. */
export function deriveSessionStatus(row, { now = Date.now(), runningIds = new Set() } = {}) {
  const id = String(row?.id ?? '')
  if (runningIds.has(id)) return 'running'
  if (row?.ended_at !== null && row?.ended_at !== undefined) return 'ended'
  const lastActivity = toMs(row?.last_activity_at) ?? toMs(row?.started_at)
  if (lastActivity !== null && now - lastActivity <= RUNNING_WINDOW_MS) return 'running'
  return 'open'
}

export function isArchived(row) {
  return Boolean(row?.archived || row?.auto_archived)
}

export function mapSessionRow(row, { now = Date.now(), runningIds = new Set(), preview, lastUserPreview } = {}) {
  const input = toNumber(row?.input_tokens)
  const output = toNumber(row?.output_tokens)
  const cacheRead = toNumber(row?.cache_read_tokens)
  const cacheWrite = toNumber(row?.cache_write_tokens)
  const reasoning = toNumber(row?.reasoning_tokens)
  const actualCost = toNumber(row?.actual_cost_usd)
  const estimatedCost = toNumber(row?.estimated_cost_usd)
  const rawTitle = String(row?.title ?? '').trim() || String(row?.display_name ?? '').trim() || null
  return {
    id: String(row?.id ?? ''),
    title: rawTitle,
    source: String(row?.source ?? ''),
    createdSource: row?.created_source ?? null,
    profileName: row?.profile_name ?? null,
    chatType: row?.chat_type ?? null,
    displayName: row?.display_name ?? null,
    model: row?.model ?? null,
    provider: row?.billing_provider ?? null,
    cwd: row?.cwd ?? null,
    parentSessionId: row?.parent_session_id ?? null,
    startedAt: toMs(row?.started_at),
    lastActivityAt: toMs(row?.last_activity_at),
    endedAt: toMs(row?.ended_at),
    endReason: row?.end_reason ?? null,
    messageCount: toNumber(row?.message_count),
    toolCallCount: toNumber(row?.tool_call_count),
    apiCallCount: toNumber(row?.api_call_count),
    tokens: { input, output, cacheRead, cacheWrite, reasoning, total: input + output },
    costUsd: actualCost > 0 ? actualCost : estimatedCost > 0 ? estimatedCost : null,
    pinned: Boolean(row?.pinned),
    archived: isArchived(row),
    hidden: Boolean(row?.hidden),
    status: deriveSessionStatus(row, { now, runningIds }),
    preview: preview !== undefined ? previewText(preview) : previewText(row?.preview),
    lastUserPreview: lastUserPreview !== undefined
      ? previewText(lastUserPreview)
      : previewText(row?.last_user_preview),
  }
}

export function compareSessions(a, b) {
  if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
  const at = a.lastActivityAt ?? a.startedAt ?? 0
  const bt = b.lastActivityAt ?? b.startedAt ?? 0
  if (at !== bt) return bt - at
  const as = a.startedAt ?? 0
  const bs = b.startedAt ?? 0
  if (as !== bs) return bs - as
  return String(a.id).localeCompare(String(b.id))
}

export function parseToolCallNames(raw) {
  if (!raw) return []
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    const list = Array.isArray(parsed) ? parsed : []
    const names = []
    for (const entry of list) {
      const name = entry?.function?.name ?? entry?.name ?? entry?.tool
      if (typeof name === 'string' && name) names.push(name)
    }
    return names
  } catch {
    return []
  }
}

export function extractMessageRow(row) {
  const role = String(row?.role ?? '')
  const rawContent = row?.content == null ? '' : String(row.content)
  const content = role === 'user' ? unwrapUserContent(rawContent) : rawContent
  const text = truncateText(content, MAX_MESSAGE_TEXT)
  const reasoningRaw = row?.reasoning ?? row?.reasoning_content ?? ''
  const reasoning = truncateText(reasoningRaw || '', MAX_REASONING_TEXT)
  return {
    id: toNumber(row?.id),
    role,
    text: text.text,
    truncated: text.truncated,
    toolName: row?.tool_name ?? null,
    toolCalls: parseToolCallNames(row?.tool_calls),
    reasoning: reasoning.text || null,
    reasoningTruncated: reasoning.truncated,
    displayKind: row?.display_kind ?? null,
    finishReason: row?.finish_reason ?? null,
    timestamp: toMs(row?.timestamp),
  }
}

export function parseSystemctlShow(stdout) {
  const values = {}
  for (const line of String(stdout ?? '').split('\n')) {
    const index = line.indexOf('=')
    if (index <= 0) continue
    values[line.slice(0, index).trim()] = line.slice(index + 1).trim()
  }
  return values
}

/**
 * Parse the newline-delimited JSON emitted by
 * `hermes chat --format stream-json`. Non-JSON status lines are ignored.
 */
export function parseStreamOutput(stdout) {
  let sessionId = null
  let resultText = null
  let result = null
  const textParts = []
  for (const line of String(stdout ?? '').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('{')) continue
    let event
    try {
      event = JSON.parse(trimmed)
    } catch {
      continue
    }
    if (event.type === 'system' && event.session_id) sessionId = String(event.session_id)
    if (event.type === 'text' && typeof event.text === 'string') textParts.push(event.text)
    if (event.type === 'result') {
      result = event
      if (event.session_id) sessionId = String(event.session_id)
      if (typeof event.text === 'string') resultText = event.text
    }
  }
  const text = resultText ?? textParts.join('')
  return {
    sessionId,
    text,
    result,
    usage: result?.tokens ?? null,
    durationMs: result?.duration_ms ?? null,
    exitCode: result?.exit_code ?? null,
  }
}

export function isAbsolutePath(value) {
  return typeof value === 'string' && isAbsolute(value)
}
