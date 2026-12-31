/**
 * dsh-hermes-agent — Host half.
 *
 * Reads the Hermes session store, inspects and controls the Hermes gateway,
 * and starts Hermes conversations from the DSH side. Everything is exposed
 * through the authenticated Fetch route `/api/dsh.hermes` and the
 * model-facing `hermes_manage` tool.
 *
 * @module dsh-hermes-agent
 */

import { createHermesStore } from './store.js'

export { Config } from './config.js'

export const name = 'dsh-hermes-agent'

/** No hard service requirements: each capability activates when its service exists. */
export const inject = []

const ROUTE = '/api/dsh.hermes'

function jsonResponse(payload, status = 200) {
  return Response.json(payload, { status, headers: { 'cache-control': 'no-store' } })
}

async function readJsonBody(request) {
  const text = await request.text()
  if (!text) return {}
  const parsed = JSON.parse(text)
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
}

function clampLimit(value, fallback, max) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return fallback
  return Math.min(max, Math.trunc(number))
}

function queryOptions(searchParams) {
  return {
    query: searchParams.get('query') ?? '',
    source: searchParams.get('source') ?? 'all',
    status: searchParams.get('status') ?? 'all',
    archived: searchParams.get('archived') ?? 'exclude',
    limit: clampLimit(searchParams.get('limit'), 150, 2000),
  }
}

function compactSession(session) {
  return {
    id: session.id,
    title: session.title,
    source: session.source,
    model: session.model,
    cwd: session.cwd,
    startedAt: session.startedAt,
    lastActivityAt: session.lastActivityAt,
    endedAt: session.endedAt,
    status: session.status,
    messageCount: session.messageCount,
    toolCallCount: session.toolCallCount,
    tokens: session.tokens,
    pinned: session.pinned,
    archived: session.archived,
    preview: session.preview,
  }
}

function createTool(store) {
  return {
    name: 'hermes_manage',
    description:
      'Inspect and manage the local Hermes Agent installation and its conversations. Actions: '
      + '"status" returns gateway state and session/token totals; "list" lists Hermes sessions with optional '
      + 'query/source/status filters; "read" returns one session and its recent messages; "send" starts a Hermes '
      + 'chat turn (with id: resume an existing session, without id: start a new one) and returns an async job; '
      + '"job" polls a chat job; "cancel" stops a queued/running job; "gateway" starts/stops/restarts the Hermes '
      + 'gateway service; "rename", "pin", "archive" (archived defaults to true) and "delete" (requires confirm: true, '
      + 'with id for one session or ids for a batch) change sessions. '
      + 'Chat jobs run through the Hermes CLI, not inside the gateway, and may take a long time.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['status', 'list', 'read', 'send', 'job', 'cancel', 'gateway', 'rename', 'pin', 'archive', 'delete'],
          description: 'Operation to perform.',
        },
        id: { type: 'string', description: 'Hermes session id, required for read/send-to-existing/rename/pin/delete.' },
        ids: { type: 'array', items: { type: 'string' }, description: 'Hermes session ids for a batch delete.' },
        message: { type: 'string', description: 'User message for send.' },
        cwd: { type: 'string', description: 'Working directory for a new conversation.' },
        query: { type: 'string', description: 'Search title, source, model, cwd, id or user message preview.' },
        source: { type: 'string', description: 'Exact Hermes session source filter (for example weixin, local, cron).' },
        status: { type: 'string', enum: ['running', 'open', 'ended', 'all'], description: 'Status filter for list.' },
        archived: { type: 'string', enum: ['exclude', 'include', 'only'], description: 'Archived-session filter for list.' },
        limit: { type: 'number', description: 'Maximum sessions or messages returned (default 30).' },
        before: { type: 'number', description: 'Message id cursor for read; returns older messages.' },
        jobId: { type: 'string', description: 'Chat job id for job/cancel.' },
        gatewayAction: { type: 'string', enum: ['start', 'stop', 'restart'], description: 'Service action for gateway.' },
        title: { type: 'string', description: 'New title for rename.' },
        pinned: { type: 'boolean', description: 'Desired pin state for pin.' },
        archived: { type: 'boolean', description: 'Desired archive state for archive (default true).' },
        confirm: { type: 'boolean', description: 'Must be true to delete a session.' },
      },
      required: ['action'],
      additionalProperties: false,
    },
    output: {
      schema: {},
      render(_args, value) {
        return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
      },
    },
    async execute(args) {
      const input = args && typeof args === 'object' ? args : {}
      const action = String(input.action ?? '')
      if (action === 'status') {
        const gateway = await store.getGatewayStatus({ fresh: true })
        const snapshot = await store.snapshot({ limit: 1, archived: 'include' })
        return {
          gateway,
          overview: snapshot.overview,
          jobCount: snapshot.jobs.length,
          home: snapshot.home,
          error: snapshot.error,
        }
      }
      if (action === 'list') {
        const snapshot = await store.snapshot({
          query: typeof input.query === 'string' ? input.query : '',
          source: typeof input.source === 'string' ? input.source : 'all',
          status: typeof input.status === 'string' ? input.status : 'all',
          archived: typeof input.archived === 'string' ? input.archived : 'exclude',
          limit: clampLimit(input.limit, 30, 200),
        })
        return {
          total: snapshot.listInfo?.total ?? snapshot.sessions.length,
          sessions: snapshot.sessions.map(compactSession),
          gateway: snapshot.gateway,
          error: snapshot.error,
        }
      }
      if (action === 'read') {
        const id = String(input.id ?? '')
        if (!id) throw new Error('id is required')
        return await store.getSession(id, { limit: clampLimit(input.limit, 30, 200), before: input.before })
      }
      if (action === 'send') {
        const message = String(input.message ?? '')
        if (!message.trim()) throw new Error('message is required')
        const id = input.id === undefined || input.id === null || input.id === '' ? undefined : String(input.id)
        return await store.sendMessage({ sessionId: id, message, cwd: input.cwd })
      }
      if (action === 'job') {
        const jobId = String(input.jobId ?? '')
        if (!jobId) throw new Error('jobId is required')
        return store.getJob(jobId)
      }
      if (action === 'cancel') {
        const jobId = String(input.jobId ?? '')
        if (!jobId) throw new Error('jobId is required')
        return store.cancelJob(jobId)
      }
      if (action === 'gateway') {
        const gatewayAction = String(input.gatewayAction ?? '')
        const accepted = await store.gatewayAction(gatewayAction)
        return { ...accepted, gateway: await store.getGatewayStatus({ fresh: true }) }
      }
      if (action === 'rename') {
        const id = String(input.id ?? '')
        if (!id) throw new Error('id is required')
        return await store.renameSession(id, input.title)
      }
      if (action === 'pin') {
        const id = String(input.id ?? '')
        if (!id) throw new Error('id is required')
        if (typeof input.pinned !== 'boolean') throw new Error('pinned must be true or false')
        return await store.pinSession(id, input.pinned)
      }
      if (action === 'archive') {
        const id = String(input.id ?? '')
        if (!id) throw new Error('id is required')
        return await store.archiveSession(id, input.archived !== false)
      }
      if (action === 'delete') {
        if (input.confirm !== true) throw new Error('confirm: true is required to delete a Hermes session')
        if (Array.isArray(input.ids)) return await store.deleteSessions(input.ids)
        const id = String(input.id ?? '')
        if (!id) throw new Error('id is required')
        return await store.deleteSession(id)
      }
      throw new Error(`unknown action: ${action}`)
    },
  }
}

export function apply(ctx, config) {
  const store = createHermesStore(ctx, config ?? {})

  ctx.effect(() => () => store.dispose(), 'dsh-hermes-agent: chat jobs')

  // Exact Fetch route on the authenticated /api channel; the browser half calls it.
  ctx.inject(['connection'], (scope) => {
    scope.effect(() => scope.connection.fetch.register({
      path: ROUTE,
      methods: ['GET', 'POST'],
      requestBody: 'buffered',
      async fetch(request) {
        try {
          if (request.method === 'GET') {
            const url = new URL(request.url)
            const snapshot = await store.snapshot(queryOptions(url.searchParams))
            return jsonResponse({ ok: true, ...snapshot })
          }
          const body = await readJsonBody(request)
          const op = String(body.op ?? '')
          if (op === 'session') {
            const id = String(body.id ?? '')
            if (!id) return jsonResponse({ ok: false, error: 'id is required' }, 400)
            const detail = store.getSession(id, {
              limit: clampLimit(body.limit, 80, 200),
              before: body.before,
            })
            return jsonResponse({ ok: true, ...detail })
          }
          if (op === 'send') {
            const message = String(body.message ?? '')
            const id = body.id === undefined || body.id === null || body.id === '' ? undefined : String(body.id)
            const job = await store.sendMessage({ sessionId: id, message, cwd: body.cwd })
            return jsonResponse({ ok: true, job, jobs: store.listJobs() })
          }
          if (op === 'cancel') {
            const jobId = String(body.jobId ?? '')
            if (!jobId) return jsonResponse({ ok: false, error: 'jobId is required' }, 400)
            return jsonResponse({ ok: true, job: store.cancelJob(jobId) })
          }
          if (op === 'job') {
            const jobId = String(body.jobId ?? '')
            if (!jobId) return jsonResponse({ ok: false, error: 'jobId is required' }, 400)
            return jsonResponse({ ok: true, job: store.getJob(jobId) })
          }
          if (op === 'rename') {
            const id = String(body.id ?? '')
            if (!id) return jsonResponse({ ok: false, error: 'id is required' }, 400)
            return jsonResponse({ ok: true, ...(await store.renameSession(id, body.title)) })
          }
          if (op === 'pin') {
            const id = String(body.id ?? '')
            if (!id) return jsonResponse({ ok: false, error: 'id is required' }, 400)
            return jsonResponse({ ok: true, ...(await store.pinSession(id, body.pinned)) })
          }
          if (op === 'archive') {
            const id = String(body.id ?? '')
            if (!id) return jsonResponse({ ok: false, error: 'id is required' }, 400)
            return jsonResponse({ ok: true, ...(await store.archiveSession(id, body.archived !== false)) })
          }
          if (op === 'delete') {
            const id = String(body.id ?? '')
            if (!id) return jsonResponse({ ok: false, error: 'id is required' }, 400)
            return jsonResponse({ ok: true, ...(await store.deleteSession(id)) })
          }
          if (op === 'deleteMany') {
            if (!Array.isArray(body.ids)) return jsonResponse({ ok: false, error: 'ids must be an array' }, 400)
            return jsonResponse({ ok: true, ...(await store.deleteSessions(body.ids)) })
          }
          if (op === 'gateway') {
            const gatewayAction = String(body.gatewayAction ?? body.action ?? '')
            const accepted = await store.gatewayAction(gatewayAction)
            return jsonResponse({ ok: true, ...accepted, gateway: await store.getGatewayStatus({ fresh: true }) })
          }
          return jsonResponse({ ok: false, error: `unknown op: ${op}` }, 400)
        } catch (error) {
          return jsonResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400)
        }
      },
    }), 'dsh-hermes-agent: api route')
  })

  // Model-facing tool; available in every profile that mounts a tool registry.
  ctx.inject(['tools'], (scope) => {
    scope.effect(() => scope.tools.register(createTool(store)), 'dsh-hermes-agent: hermes_manage tool')
  })
}
