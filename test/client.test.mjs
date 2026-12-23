import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { JSDOM } from 'jsdom'

const require = createRequire(import.meta.url)
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
  url: 'http://127.0.0.1:3080/',
  pretendToBeVisual: true,
})
globalThis.window = dom.window
globalThis.document = dom.window.document
globalThis.HTMLElement = dom.window.HTMLElement
globalThis.Node = dom.window.Node
globalThis.Event = dom.window.Event
globalThis.MouseEvent = dom.window.MouseEvent
globalThis.KeyboardEvent = dom.window.KeyboardEvent
globalThis.IS_REACT_ACT_ENVIRONMENT = true
dom.window.confirm = () => true

const React = require('react')
const ReactDOMClient = require('react-dom/client')
const act = React.act

const clientSource = readFileSync(fileURLToPath(new URL('../lib/client.js', import.meta.url)), 'utf8')

function setup({ fetchImpl }) {
  globalThis.fetch = fetchImpl
  let registration = null
  dom.window.__ModuleLoader__ = { load(reg) { registration = reg } }
  new Function('window', clientSource)(dom.window)
  assert.ok(registration, 'bundle registers a module factory')
  const exports = registration.factory((spec) => {
    if (spec === 'react') return React
    return require(spec)
  })
  return { registration, plugin: exports }
}

function makeHost() {
  const locales = new Map()
  const registrations = []
  const disposers = []
  const ctx = {
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') disposers.push(dispose)
      return dispose
    },
    locale: {
      register(ns, dicts) { locales.set(ns, dicts); return () => {} },
      bind(ns) { return (key) => locales.get(ns)?.zh?.[key] ?? key },
      getSnapshot() { return { active: 'zh', revision: 0 } },
    },
    slots: {
      inject(name, callback) { return callback() },
      register(options, component) {
        registrations.push({ options, component, slot: options.name })
        return () => {}
      },
    },
  }
  return {
    ctx,
    locales,
    registrations,
    dispose: () => {
      while (disposers.length) {
        try { disposers.pop()() } catch { /* already disposed */ }
      }
    },
  }
}

function payload() {
  const now = Date.now()
  return {
    ok: true,
    generatedAt: now,
    home: '/home/u/.hermes',
    stateDb: '/home/u/.hermes/state.db',
    error: null,
    gateway: {
      provider: 'systemd',
      state: 'running',
      activeState: 'active',
      subState: 'running',
      pid: 1234,
      memoryBytes: 200 * 1024 * 1024,
      activeAgents: 0,
      version: '0.22.2',
      serviceUnit: 'hermes-gateway',
      platforms: [{ name: 'weixin', state: 'connected', error: null }],
      controllable: true,
      since: 'Mon 2026-12-21 09:21:05 CST',
    },
    overview: {
      totalSessions: 2,
      runningSessions: 1,
      openSessions: 0,
      endedSessions: 1,
      archivedSessions: 0,
      hiddenSessions: 0,
      totalMessages: 10,
      totalToolCalls: 3,
      tokens: { input: 1000, output: 200, cacheRead: 100, cacheWrite: 0, total: 1200 },
      costUsd: 0.02,
      sources: [],
      models: [{ model: 'deepseek-v4.1-flash', sessions: 2, input: 1000, output: 200, total: 1200 }],
    },
    listInfo: { total: 2, hasMore: false, sourceLimited: false },
    jobs: [],
    sessions: [
      {
        id: 's1',
        title: 'Alpha',
        source: 'weixin',
        model: 'deepseek-v4.1-flash',
        cwd: '/tmp/a',
        startedAt: now - 10000,
        lastActivityAt: now - 1000,
        endedAt: null,
        messageCount: 4,
        toolCallCount: 1,
        tokens: { total: 1000 },
        pinned: true,
        archived: false,
        preview: 'Alpha preview',
        status: 'running',
      },
      {
        id: 's2',
        title: 'Beta',
        source: 'cron',
        model: 'm2',
        cwd: '/tmp/b',
        startedAt: now - 100000,
        lastActivityAt: now - 50000,
        endedAt: now - 40000,
        messageCount: 2,
        toolCallCount: 0,
        tokens: { total: 200 },
        pinned: false,
        archived: false,
        preview: 'Beta preview',
        status: 'ended',
      },
    ],
  }
}

function detailFor(session, now = Date.now()) {
  return {
    ok: true,
    session,
    hasMore: false,
    messages: [
      { id: 1, role: 'user', text: 'hello user', truncated: false, toolCalls: [], reasoning: null, timestamp: now - 2000 },
      {
        id: 2,
        role: 'assistant',
        text: 'hello from hermes',
        truncated: false,
        toolCalls: ['terminal'],
        reasoning: 'thinking about it',
        timestamp: now - 1500,
      },
      { id: 3, role: 'tool', text: 'tool output', toolName: 'terminal', truncated: false, toolCalls: [], reasoning: null, timestamp: now - 1400 },
    ],
  }
}

const mounted = []
const hosts = []

test.after(() => { dom.window.close() })

test.afterEach(async () => {
  while (mounted.length > 0) {
    const root = mounted.pop()
    try { await act(async () => root.unmount()) } catch { /* already unmounted */ }
  }
  while (hosts.length > 0) hosts.pop().dispose()
  dom.window.document.body.innerHTML = ''
})

function setInputValue(input, value) {
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set
  setter.call(input, value)
  input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
}

function click(element) {
  element.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
}

function findButton(container, text) {
  return [...container.querySelectorAll('button')].find((button) => button.textContent.includes(text))
}

async function renderPanel() {
  const snapshot = payload()
  const posts = []
  const state = { data: snapshot }
  const fetcher = async (url, init) => {
    if (init && init.method === 'POST') {
      const body = JSON.parse(init.body)
      posts.push(body)
      if (body.op === 'session') {
        const session = state.data.sessions.find((entry) => entry.id === body.id) || state.data.sessions[0]
        return { ok: true, status: 200, json: async () => detailFor(session) }
      }
      if (body.op === 'gateway') return { ok: true, status: 200, json: async () => ({ ok: true }) }
      return { ok: true, status: 200, json: async () => ({ ok: true }) }
    }
    return { ok: true, status: 200, json: async () => state.data }
  }
  const { plugin } = setup({ fetchImpl: fetcher })
  const host = makeHost()
  hosts.push(host)
  plugin.apply(host.ctx)
  const mainReg = host.registrations.find((registration) => registration.slot === 'main' && registration.options.key === 'hermes')
  assert.ok(mainReg, 'main panel registered with key hermes')
  const container = dom.window.document.createElement('div')
  dom.window.document.body.appendChild(container)
  const root = ReactDOMClient.createRoot(container)
  mounted.push(root)
  await act(async () => {
    root.render(React.createElement(mainReg.component, {}))
  })
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 40)) })
  return { container, root, posts, host }
}

test('client bundle registers the Hermes sidebar entry, panel and matching dictionaries', () => {
  const { plugin, registration } = setup({ fetchImpl: async () => ({ ok: true, json: async () => payload() }) })
  assert.equal(registration.id, 'dsh-hermes-plugin')
  assert.equal(plugin.name, 'dsh-hermes-plugin')
  assert.deepEqual(plugin.inject, ['slots', 'locale'])
  const host = makeHost()
  plugin.apply(host.ctx)
  const dicts = host.locales.get('dshHermes')
  assert.ok(dicts.zh && dicts.en)
  assert.equal(Object.keys(dicts.zh).length, Object.keys(dicts.en).length)
  for (const key of ['panel.title', 'gateway.restart', 'session.loadMore', 'composer.hint', 'job.cancel']) {
    assert.ok(dicts.zh[key], `zh dictionary contains ${key}`)
    assert.ok(dicts.en[key], `en dictionary contains ${key}`)
  }
  const sidebar = host.registrations.find((registration) => registration.slot === 'sidebar.panellist')
  assert.equal(sidebar.options.id, 'hermes')
  assert.equal(sidebar.options.label(), 'Hermes')
  const icon = sidebar.component({ size: 16 })
  assert.equal(typeof icon.type, 'function')
})

test('panel shows the gateway, session cards, filters and one conversation transcript', async () => {
  const { container, posts } = await renderPanel()
  const text = container.textContent
  assert.match(text, /Hermes/)
  assert.match(text, /运行中/)
  assert.match(text, /weixin · connected/)
  assert.match(text, /Alpha/)
  assert.match(text, /Beta/)
  assert.equal(container.querySelectorAll('.dh-session').length, 2)

  const search = container.querySelector('.dh-search')
  await act(async () => {
    setInputValue(search, 'beta')
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  assert.equal(container.querySelectorAll('.dh-session').length, 1)
  assert.match(container.querySelector('.dh-session-title').textContent, /Beta/)
  await act(async () => {
    setInputValue(search, '')
    await new Promise((resolve) => setTimeout(resolve, 20))
  })

  const restart = findButton(container, '重启')
  assert.ok(restart, 'gateway restart button exists')
  await act(async () => {
    click(restart)
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  assert.ok(posts.some((body) => body.op === 'gateway' && body.gatewayAction === 'restart'))

  const firstSession = container.querySelector('.dh-session')
  await act(async () => {
    click(firstSession)
    await new Promise((resolve) => setTimeout(resolve, 40))
  })
  assert.ok(posts.some((body) => body.op === 'session' && body.id === 's1'))
  assert.equal(container.querySelector('.dh-detail-title').textContent, 'Alpha')
  assert.match(container.textContent, /hello user/)
  assert.match(container.textContent, /hello from hermes/)
  assert.match(container.textContent, /tool output/)
  assert.match(container.textContent, /调用工具：terminal/)
  assert.match(container.textContent, /思考过程/)
})
