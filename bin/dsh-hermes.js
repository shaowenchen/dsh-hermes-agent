#!/usr/bin/env node
/**
 * Offline companion for dsh-hermes-plugin. Reads the same Hermes state.db and
 * gateway state as the panel; mutations still go through the Hermes CLI.
 */

import { createHermesStore } from '../lib/store.js'

function parseArgs(argv) {
  const positional = []
  const flags = {}
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (!arg.startsWith('--')) {
      positional.push(arg)
      continue
    }
    const equal = arg.indexOf('=')
    if (equal > 2) {
      flags[arg.slice(2, equal)] = arg.slice(equal + 1)
      continue
    }
    const name = arg.slice(2)
    const next = argv[index + 1]
    if (next !== undefined && !next.startsWith('--')) {
      flags[name] = next
      index += 1
    } else {
      flags[name] = true
    }
  }
  return { positional, flags }
}

function numberFlag(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? Math.trunc(number) : fallback
}

function table(rows, columns) {
  const widths = columns.map((column) => Math.max(
    column.title.length,
    ...rows.map((row) => String(column.value(row) ?? '').length),
  ))
  const line = (cells) => cells.map((cell, index) => String(cell ?? '').padEnd(widths[index])).join('  ').trimEnd()
  return [
    line(columns.map((column) => column.title)),
    line(columns.map((column) => '—'.repeat(column.title.length))),
    ...rows.map((row) => line(columns.map((column) => column.value(row)))),
  ].join('\n')
}

function statusLine(session) {
  return session.title || session.preview || session.id.slice(0, 16)
}

function printUsage() {
  console.log(`dsh-hermes — inspect and control the local Hermes Agent installation

Usage:
  dsh-hermes status [--json]
  dsh-hermes list [--query TEXT] [--source SOURCE] [--status running|open|ended]
                 [--archived exclude|include|only] [--limit N] [--json]
  dsh-hermes show <session-id> [--limit N] [--before MESSAGE-ID] [--json]
  dsh-hermes gateway [status|start|stop|restart] [--json]

Global options:
  --home PATH     Hermes home (default: $HERMES_HOME or ~/.hermes)
  --binary PATH   Hermes CLI binary
  --json          Print JSON instead of text

Examples:
  dsh-hermes status
  dsh-hermes list --source weixin --status running --limit 20
  dsh-hermes show local-abc123 --limit 40
  dsh-hermes gateway restart --json`)
}

const { positional, flags } = parseArgs(process.argv.slice(2))
const command = positional[0] || 'help'
const json = flags.json === true
const config = {}
if (typeof flags.home === 'string') config.home = flags.home
if (typeof flags.binary === 'string') config.binary = flags.binary
const store = createHermesStore({ logger: { warn() {}, info() {}, error() {} } }, config)

try {
  if (command === 'help' || flags.help === true) {
    printUsage()
  } else if (command === 'status') {
    const gateway = await store.getGatewayStatus({ fresh: true })
    const snapshot = await store.snapshot({ limit: 1, archived: 'include' })
    const payload = { gateway, overview: snapshot.overview, home: snapshot.home, error: snapshot.error }
    if (json) {
      console.log(JSON.stringify(payload, null, 2))
    } else {
      const overview = snapshot.overview
      console.log(`Hermes home: ${snapshot.home}`)
      console.log(`Gateway: ${gateway.state} (${gateway.provider}${gateway.pid ? `, PID ${gateway.pid}` : ''})`)
      for (const platform of gateway.platforms || []) {
        console.log(`  ${platform.name}: ${platform.state}${platform.error ? ` — ${platform.error}` : ''}`)
      }
      if (overview) {
        console.log(`Sessions: ${overview.totalSessions} (running ${overview.runningSessions}, open ${overview.openSessions}, archived ${overview.archivedSessions})`)
        console.log(`Messages: ${overview.totalMessages}, tool calls: ${overview.totalToolCalls}`)
        console.log(`Tokens: input ${overview.tokens.input}, output ${overview.tokens.output}, cache read ${overview.tokens.cacheRead}`)
      }
      if (snapshot.error) console.log(`Error: ${snapshot.error}`)
    }
  } else if (command === 'list') {
    const snapshot = await store.snapshot({
      query: typeof flags.query === 'string' ? flags.query : '',
      source: typeof flags.source === 'string' ? flags.source : 'all',
      status: typeof flags.status === 'string' ? flags.status : 'all',
      archived: typeof flags.archived === 'string' ? flags.archived : 'exclude',
      limit: numberFlag(flags.limit, 30),
    })
    if (json) {
      console.log(JSON.stringify({
        total: snapshot.listInfo.total,
        sessions: snapshot.sessions,
        error: snapshot.error,
      }, null, 2))
    } else {
      const rows = snapshot.sessions
      if (rows.length === 0) {
        console.log('No Hermes sessions matched.')
      } else {
        console.log(table(rows, [
          { title: 'ID', value: (row) => row.id },
          { title: 'TITLE', value: (row) => statusLine(row) },
          { title: 'SOURCE', value: (row) => row.source },
          { title: 'STATUS', value: (row) => row.status },
          { title: 'MSGS', value: (row) => row.messageCount },
          { title: 'LAST', value: (row) => row.lastActivityAt ? new Date(row.lastActivityAt).toISOString() : '—' },
        ]))
      }
      console.log(`\n${rows.length} of ${snapshot.listInfo.total} matching sessions`)
      if (snapshot.error) console.log(`Error: ${snapshot.error}`)
    }
  } else if (command === 'show') {
    const id = positional[1]
    if (!id) throw new Error('session id is required')
    const detail = store.getSession(id, {
      limit: numberFlag(flags.limit, 80),
      before: flags.before,
    })
    if (json) {
      console.log(JSON.stringify({ ok: true, ...detail }, null, 2))
    } else {
      const session = detail.session
      console.log(`${session.title || session.id}`)
      console.log(`Source: ${session.source}  Status: ${session.status}  Model: ${session.model || '—'}`)
      if (session.cwd) console.log(`Directory: ${session.cwd}`)
      console.log(`Messages: ${session.messageCount}  Tokens: ${session.tokens.total}  Updated: ${session.lastActivityAt ? new Date(session.lastActivityAt).toISOString() : '—'}`)
      console.log('')
      for (const message of detail.messages) {
        const label = message.toolName ? `${message.role}:${message.toolName}` : message.role
        const text = message.text.replace(/\n/g, '\n    ')
        console.log(`[${label}] ${text || '(empty)'}`)
        console.log('')
      }
      if (detail.hasMore) console.log('(older messages omitted; pass --before with the first message id or use --json)')
    }
  } else if (command === 'gateway') {
    const action = positional[1] || 'status'
    if (!['status', 'start', 'stop', 'restart'].includes(action)) {
      throw new Error(`unsupported gateway action: ${action}`)
    }
    if (action === 'status') {
      const gateway = await store.getGatewayStatus({ fresh: true })
      if (json) console.log(JSON.stringify(gateway, null, 2))
      else {
        console.log(`Gateway: ${gateway.state} (${gateway.provider}${gateway.pid ? `, PID ${gateway.pid}` : ''})`)
        for (const platform of gateway.platforms || []) console.log(`  ${platform.name}: ${platform.state}`)
      }
    } else {
      const accepted = await store.gatewayAction(action)
      if (json) {
        console.log(JSON.stringify({ ...accepted, gateway: await store.getGatewayStatus({ fresh: true }) }, null, 2))
      } else {
        console.log(`Accepted ${action} (${accepted.provider})`)
      }
    }
  } else {
    printUsage()
    process.exitCode = 2
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
} finally {
  store.dispose()
}
