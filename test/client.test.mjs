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
      sources: [
        { source: 'weixin', sessions: 1, running: 1 },
        { source: 'cron', sessions: 1, running: 0 },
      ],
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
  dom.window.localStorage.clear()
})

function setInputValue(input, value) {
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set
  setter.call(input, value)
  input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
}

function setTextareaValue(textarea, value) {
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set
  setter.call(textarea, value)
  textarea.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
}

function click(element) {
  element.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
}

function findButton(container, label) {
  return [...container.querySelectorAll('button')].find((button) => button.getAttribute('aria-label') === label)
}

function assertShortClickableLabels(container, context) {
  const short = (text) => /^[\u4e00-\u9fff]{2,4}$/.test(text) || /^[A-Za-z]+$/.test(text)
  for (const element of container.querySelectorAll('button, a, summary')) {
    if (element.matches('.dh-icon-btn, .dh-rail-item, .dh-rail-backdrop, .dh-md a, .dh-tool-summary')) continue
    const text = element.textContent.replace(/\s+/g, ' ').trim()
    if (!text) continue
    assert.ok(short(text), `${context}: clickable text must be one word or 2-4 Chinese characters: "${text}"`)
  }
}

async function renderPanel({ initialData, postHandler } = {}) {
  const snapshot = initialData || payload()
  const posts = []
  const state = { data: snapshot, details: {} }
  const fetcher = async (url, init) => {
    if (init && init.method === 'POST') {
      const body = JSON.parse(init.body)
      posts.push(body)
      const handled = postHandler ? await postHandler(body, state) : undefined
      if (handled) return handled
      if (body.op === 'session') {
        if (state.details[body.id]) return { ok: true, status: 200, json: async () => state.details[body.id] }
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
  return { container, root, posts, host, state }
}

test('client bundle registers the Hermes sidebar entry, panel and matching dictionaries', () => {
  const { plugin, registration } = setup({ fetchImpl: async () => ({ ok: true, json: async () => payload() }) })
  assert.equal(registration.id, 'dsh-hermes-agent')
  assert.equal(plugin.name, 'dsh-hermes-agent')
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
  for (const key of [
    'chat.selectAllShort',
    'chat.selectNoneShort',
    'chat.deleteSelectedShort',
    'chat.suggest1Short',
    'chat.suggest2Short',
    'chat.suggest3Short',
  ]) {
    assert.match(dicts.zh[key], /^[\u4e00-\u9fff]{2,4}$/, `zh ${key} is 2-4 characters`)
    assert.match(dicts.en[key], /^[A-Za-z]+$/, `en ${key} is one word`)
  }
  const sidebar = host.registrations.find((registration) => registration.slot === 'sidebar.panellist')
  assert.equal(sidebar.options.id, 'hermes')
  assert.equal(sidebar.options.label(), 'Hermes')
  const icon = sidebar.component({ size: 16 })
  assert.equal(typeof icon.type, 'function')
  const svg = icon.type({ size: 16 })
  assert.equal(svg.type, 'svg')
  assert.equal(svg.props.width, 16)
  assert.equal(svg.props.height, 16)
  assert.equal(svg.props.strokeWidth, 2.8)
  assert.equal(svg.props.style.display, 'block')
  assert.ok(svg.props.children.length >= 4)
  assert.equal(icon.type({ size: 0 }).props.width, 16)
})

test('primary buttons use the host action colors so labels stay readable in both themes', () => {
  assert.match(clientSource, /\.dh-icon-btn-primary\{[^}]*background:var\(--dsw-alias-button-info-fill,#4d6bfe\)[^}]*color:var\(--dsw-alias-label-on-color,#fff\)/)
  assert.match(clientSource, /\.dh-icon-btn-primary:hover:not\(:disabled\)\{[^}]*background:var\(--dsw-alias-button-info-hover,#4d6bfe\)/)
})

test('panel shows gateway stats and opens a conversation summary', async () => {
  const { container, posts } = await renderPanel()
  assert.ok(container.querySelector('.dh-chat'), 'chat tab is the default view')
  assert.match(container.textContent, /直接和 Hermes 对话/)
  const tabs = [...container.querySelectorAll('.dh-tab')]
  assert.equal(tabs.length, 2)
  await act(async () => {
    click(tabs[1])
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  assert.equal(container.querySelector('.dh-chat'), null)
  assert.ok(container.querySelector('.dh-stats-page'))
  const text = container.textContent
  assert.match(text, /运行中/)
  assert.match(text, /weixin · connected/)
  assert.match(text, /Token 用量/)
  assert.match(text, /会话来源/)
  assert.match(text, /模型用量/)
  assert.match(text, /deepseek-v4.1-flash/)
  assert.equal(container.querySelectorAll('.dh-session').length, 0)

  const restart = findButton(container, 'Restart gateway')
  assert.ok(restart, 'gateway restart button exists')
  await act(async () => {
    click(restart)
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  assert.ok(posts.some((body) => body.op === 'gateway' && body.gatewayAction === 'restart'))

  await act(async () => {
    click(container.querySelector('button[aria-label="Chat"]'))
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  const alpha = [...container.querySelectorAll('.dh-rail-item:not(.dh-rail-new)')]
    .find((item) => item.textContent.includes('Alpha'))
  assert.ok(alpha)
  await act(async () => {
    click(alpha)
    await new Promise((resolve) => setTimeout(resolve, 70))
  })
  const details = findButton(container, 'Open in sessions')
  assert.ok(details, 'chat view exposes conversation details')
  await act(async () => {
    click(details)
    await new Promise((resolve) => setTimeout(resolve, 60))
  })
  assert.ok(posts.some((body) => body.op === 'session' && body.id === 's1'))
  assert.equal(container.querySelector('.dh-detail-title').textContent, 'Alpha')
  assert.match(container.textContent, /hello user/)
  assert.match(container.textContent, /hello from hermes/)
  assert.match(container.textContent, /tool output/)
  assert.match(container.textContent, /调用工具：terminal/)
  assert.match(container.textContent, /思考过程/)
})

test('stats tab shows source and model statistics', async () => {
  const { container } = await renderPanel()
  await act(async () => {
    click(container.querySelector('button[aria-label="Stats"]'))
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  assert.ok(container.querySelector('.dh-stats-page'))
  assert.equal(container.querySelectorAll('.dh-session').length, 0)
  const text = container.textContent
  assert.match(text, /会话来源/)
  assert.match(text, /模型用量/)
  assert.match(text, /weixin/)
  assert.match(text, /deepseek-v4.1-flash/)
  assert.ok(container.querySelectorAll('.dh-stat-track').length >= 2)
})

test('rail context menu exposes conversation actions', async () => {
  const { container, posts } = await renderPanel()
  const originalPrompt = dom.window.prompt
  dom.window.prompt = () => 'Beta renamed'
  try {
    const openMenu = async (title) => {
      const item = [...container.querySelectorAll('.dh-rail-item:not(.dh-rail-new)')]
        .find((entry) => entry.textContent.includes(title))
      assert.ok(item)
      await act(async () => {
        item.dispatchEvent(new dom.window.MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 120,
          clientY: 160,
        }))
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
      const menu = container.querySelector('.dh-context-menu')
      assert.ok(menu)
      assert.equal(menu.getAttribute('role'), 'menu')
      return menu
    }
    const menuButton = (menu, text) => [...menu.querySelectorAll('button')]
      .find((button) => button.textContent.trim() === text)

    let menu = await openMenu('Beta')
    assert.deepEqual(
      [...menu.querySelectorAll('button')].map((button) => button.textContent.trim()),
      ['置顶', '重命名', '归档', '删除'],
    )
    await act(async () => {
      click(menuButton(menu, '置顶'))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    assert.ok(posts.some((body) => body.op === 'pin' && body.id === 's2' && body.pinned === true))
    assert.equal(container.querySelector('.dh-context-menu'), null)

    menu = await openMenu('Beta')
    await act(async () => {
      click(menuButton(menu, '重命名'))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    assert.ok(posts.some((body) => body.op === 'rename' && body.id === 's2' && body.title === 'Beta renamed'))

    menu = await openMenu('Beta')
    await act(async () => {
      click(menuButton(menu, '归档'))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    assert.ok(posts.some((body) => body.op === 'archive' && body.id === 's2' && body.archived === true))

    menu = await openMenu('Beta')
    await act(async () => {
      click(menuButton(menu, '删除'))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    assert.ok(posts.some((body) => body.op === 'delete' && body.id === 's2'))
  } finally {
    dom.window.prompt = originalPrompt
  }
})

test('rail exposes a touch actions button that opens and dismisses the menu', async () => {
  const { container } = await renderPanel()
  const wait = () => new Promise((resolve) => setTimeout(resolve, 20))
  const moreButtons = [...container.querySelectorAll('.dh-rail-more-btn')]
  assert.equal(moreButtons.length, 2)
  const more = moreButtons[0]
  assert.equal(more.getAttribute('aria-label'), 'Conversation actions')
  assert.equal(more.getAttribute('title'), 'Conversation actions')
  await act(async () => {
    click(more)
    await wait()
  })
  const menu = container.querySelector('.dh-context-menu')
  assert.ok(menu)
  assert.deepEqual(
    [...menu.querySelectorAll('button')].map((button) => button.textContent.trim()),
    ['取消置顶', '重命名', '归档', '删除'],
  )
  await act(async () => {
    dom.window.document.body.dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true }))
    await wait()
  })
  assert.equal(container.querySelector('.dh-context-menu'), null)
})

test('rail supports selecting and batch deleting conversations', async () => {
  const { container, posts } = await renderPanel({
    postHandler: async (body, hostState) => {
      if (body.op !== 'deleteMany') return undefined
      const ids = new Set(body.ids)
      hostState.data = {
        ...hostState.data,
        sessions: hostState.data.sessions.filter((session) => !ids.has(session.id)),
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          ids: body.ids,
          deleted: body.ids.map((id) => ({ id, output: 'done' })),
          failed: [],
        }),
      }
    },
  })
  const wait = () => new Promise((resolve) => setTimeout(resolve, 30))
  const selectToggle = findButton(container, 'Select conversations')
  assert.ok(selectToggle)
  await act(async () => {
    click(selectToggle)
    await wait()
  })
  assert.ok(container.querySelector('.dh-rail-selectbar'))
  assert.equal(container.querySelectorAll('.dh-rail-more-btn').length, 0)
  assert.equal(container.querySelector('.dh-rail-selectcount').textContent.trim(), '已选 0 项')
  assert.equal(container.querySelector('.dh-rail-delete-btn').disabled, true)
  assert.equal(container.querySelector('.dh-rail-selectall').textContent.trim(), '全选')
  assert.equal(container.querySelector('.dh-rail-selectall').getAttribute('title'), '全选')
  assert.equal(container.querySelector('.dh-rail-selectall').getAttribute('aria-label'), '全选')
  assert.equal(container.querySelector('.dh-rail-delete-btn').textContent.trim(), '删除')
  assert.equal(container.querySelector('.dh-rail-delete-btn').getAttribute('title'), '删除选中')
  assert.equal(container.querySelector('.dh-rail-delete-btn').getAttribute('aria-label'), '删除选中')

  let items = [...container.querySelectorAll('.dh-rail-item:not(.dh-rail-new)')]
  assert.equal(items.length, 2)
  await act(async () => {
    click(items[0])
    await wait()
  })
  assert.equal(container.querySelector('.dh-rail-selectcount').textContent.trim(), '已选 1 项')
  assert.equal(container.querySelector('.dh-rail-item[data-selected="true"]')?.textContent.includes('Alpha'), true)
  assert.equal(container.querySelector('.dh-rail-delete-btn').disabled, false)
  assert.equal(posts.some((body) => body.op === 'session'), false)

  await act(async () => {
    click(container.querySelector('.dh-rail-selectall'))
    await wait()
  })
  assert.equal(container.querySelector('.dh-rail-selectcount').textContent.trim(), '已选 2 项')
  assert.equal(container.querySelector('.dh-rail-selectall').textContent.trim(), '清空')
  assert.equal(container.querySelector('.dh-rail-selectall').getAttribute('title'), '取消全选')
  assert.equal(container.querySelector('.dh-rail-selectall').getAttribute('aria-label'), '取消全选')
  await act(async () => {
    click(container.querySelector('.dh-rail-selectall'))
    await wait()
  })
  assert.equal(container.querySelector('.dh-rail-selectcount').textContent.trim(), '已选 0 项')

  items = [...container.querySelectorAll('.dh-rail-item:not(.dh-rail-new)')]
  await act(async () => {
    click(items[0])
    await wait()
  })
  await act(async () => {
    click(container.querySelector('.dh-rail-delete-btn'))
    await wait()
  })
  assert.ok(posts.some((body) => body.op === 'deleteMany'
    && Array.isArray(body.ids)
    && body.ids.length === 1
    && body.ids[0] === 's1'))
  assert.equal(posts.some((body) => body.op === 'delete'), false)
  assert.equal(container.querySelector('.dh-rail-selectbar'), null)
  assert.equal(container.querySelector('.dh-rail-item[data-selected="true"]'), null)
  items = [...container.querySelectorAll('.dh-rail-item:not(.dh-rail-new)')]
  assert.equal(items.length, 1)
  assert.match(items[0].textContent, /Beta/)
})

test('chat tab sends a message, shows streamed output, then opens the created session', async () => {
  const initial = payload()
  initial.sessions = []
  initial.overview = {
    ...initial.overview,
    totalSessions: 0,
    runningSessions: 0,
    openSessions: 0,
    endedSessions: 0,
    archivedSessions: 0,
    totalMessages: 0,
    totalToolCalls: 0,
    tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    models: [],
    costUsd: null,
  }
  initial.listInfo = { total: 0, hasMore: false, sourceLimited: false }
  let runningJob = null
  const { container, posts, state } = await renderPanel({
    initialData: initial,
    postHandler: async (body, hostState) => {
      if (body.op !== 'send') return undefined
      runningJob = {
        id: 'job-1',
        kind: 'chat',
        status: 'running',
        sessionId: null,
        resultSessionId: null,
        messagePreview: body.message,
        queuedAt: Date.now(),
        startedAt: Date.now(),
        endedAt: null,
        exitCode: null,
        error: null,
        output: null,
        partialText: 'Hel',
        activity: 'terminal',
        durationMs: null,
        usage: null,
      }
      hostState.data = { ...hostState.data, jobs: [runningJob] }
      return { ok: true, status: 200, json: async () => ({ ok: true, job: runningJob, jobs: [runningJob] }) }
    },
  })

  assert.ok(container.querySelector('.dh-chat'))
  const textarea = container.querySelector('.dh-chat .dh-composer-input')
  assert.ok(textarea)
  await act(async () => {
    setTextareaValue(textarea, '你好 Hermes')
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
  const sendButton = container.querySelector('.dh-chat .dh-composer .dh-composer-send')
  assert.ok(sendButton && !sendButton.disabled)
  await act(async () => {
    click(sendButton)
    await new Promise((resolve) => setTimeout(resolve, 60))
  })
  assert.ok(posts.some((body) => body.op === 'send' && body.message === '你好 Hermes'))
  assert.match(container.textContent, /你好 Hermes/)
  assert.match(container.textContent, /Hel/)
  assert.match(container.textContent, /正在调用 terminal/)
  assert.ok(container.querySelector('.dh-msg-streaming'))
  assert.ok(container.querySelector('.dh-msg-pending'))

  const created = {
    ...payload().sessions[0],
    id: 's9',
    title: 'Auto session',
    source: 'oneshot',
    preview: '你好 Hermes',
    messageCount: 2,
    pinned: false,
    status: 'running',
    lastActivityAt: Date.now(),
  }
  state.details.s9 = {
    ok: true,
    session: created,
    hasMore: false,
    messages: [
      { id: 1, role: 'user', text: '你好 Hermes', truncated: false, toolCalls: [], reasoning: null, timestamp: Date.now() - 1000 },
      { id: 2, role: 'assistant', text: 'Hello', truncated: false, toolCalls: [], reasoning: null, timestamp: Date.now() },
    ],
  }
  state.data = {
    ...state.data,
    jobs: [{
      ...runningJob,
      status: 'succeeded',
      resultSessionId: 's9',
      output: 'Hello',
      partialText: 'Hello',
      activity: null,
      endedAt: Date.now(),
      exitCode: 0,
    }],
    sessions: [created],
    listInfo: { total: 1, hasMore: false, sourceLimited: false },
  }
  const refresh = findButton(container, 'Refresh')
  assert.ok(refresh, 'refresh button exists')
  await act(async () => {
    click(refresh)
    await new Promise((resolve) => setTimeout(resolve, 80))
  })
  assert.ok(posts.some((body) => body.op === 'session' && body.id === 's9'))
  assert.equal(container.querySelector('.dh-chat-title').textContent, 'Auto session')
  assert.match(container.textContent, /Hello/)
  assert.equal(container.querySelector('.dh-msg-streaming'), null)
  assert.equal(container.querySelector('.dh-msg-pending'), null)
  assert.equal(container.querySelectorAll('.dh-msg').length, 2)
})

test('chat tab lists recent conversations in a rail and switches transcript without leaving chat', async () => {
  const { container, posts } = await renderPanel()
  assert.ok(container.querySelector('.dh-chat-layout'))
  assert.ok(container.querySelector('.dh-rail'))
  const railItems = [...container.querySelectorAll('.dh-rail-item:not(.dh-rail-new)')]
  assert.equal(railItems.length, 2)
  assert.match(container.querySelector('.dh-rail').textContent, /Alpha/)
  assert.match(container.querySelector('.dh-rail').textContent, /Beta/)
  assert.deepEqual([...container.querySelectorAll('.dh-rail-status')].map((badge) => badge.textContent.trim()), ['进行中', '已结束'])

  const search = container.querySelector('.dh-rail-search')
  await act(async () => {
    setInputValue(search, 'beta')
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  assert.equal(container.querySelectorAll('.dh-rail-item:not(.dh-rail-new)').length, 1)
  await act(async () => {
    setInputValue(search, '')
    await new Promise((resolve) => setTimeout(resolve, 20))
  })

  const beta = [...container.querySelectorAll('.dh-rail-item:not(.dh-rail-new)')]
    .find((item) => item.textContent.includes('Beta'))
  assert.ok(beta)
  await act(async () => {
    click(beta)
    await new Promise((resolve) => setTimeout(resolve, 60))
  })
  assert.ok(posts.some((body) => body.op === 'session' && body.id === 's2'))
  assert.equal(container.querySelector('.dh-chat-title').textContent, 'Beta')
  const cronComposer = container.querySelector('.dh-chat .dh-composer-input')
  assert.equal(cronComposer.disabled, true)
  assert.equal(cronComposer.getAttribute('placeholder'), '定时任务会话仅可查看')
  assert.match(container.querySelector('.dh-composer-note')?.textContent || '', /定时任务会话仅可查看/)
  assert.match(container.querySelector('.dh-rail').textContent, /Beta/)
  assert.equal(container.querySelector('.dh-rail-item[data-active="true"]')?.textContent.includes('Beta'), true)
  assert.equal(dom.window.localStorage.getItem('dsh-hermes.chat-session'), 's2')
})

test('chat transcript renders Markdown, code blocks and message actions', async () => {
  const markdownText = [
    '**粗体** 和 `行内代码`',
    '',
    '```js',
    'console.log(1)',
    '```',
    '',
    '- 第一项',
    '- 第二项',
  ].join('\n')
  const { container } = await renderPanel({
    initialData: payload(),
    postHandler: async (body) => {
      if (body.op !== 'session') return undefined
      const session = payload().sessions.find((entry) => entry.id === body.id) || payload().sessions[0]
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          session,
          hasMore: false,
          messages: [
            {
              id: 1,
              role: 'assistant',
              text: markdownText,
              truncated: false,
              toolCalls: [],
              reasoning: null,
              timestamp: Date.now(),
            },
          ],
        }),
      }
    },
  })
  const item = container.querySelector('.dh-rail-item:not(.dh-rail-new)')
  await act(async () => {
    click(item)
    await new Promise((resolve) => setTimeout(resolve, 60))
  })
  assert.equal(container.querySelector('.dh-md strong')?.textContent, '粗体')
  assert.equal(container.querySelector('.dh-md-code')?.textContent, '行内代码')
  assert.equal(container.querySelector('.dh-md-codeblock pre')?.textContent, 'console.log(1)')
  assert.equal(container.querySelectorAll('.dh-md-list li').length, 2)
  const messageCopy = container.querySelector('.dh-msg-copy')
  assert.ok(messageCopy)
  assert.equal(messageCopy.textContent, '')
  assert.equal(messageCopy.getAttribute('aria-label'), 'Copy')
  assert.equal(messageCopy.getAttribute('title'), 'Copy')
  assert.ok(messageCopy.querySelector('svg'))
  const codeCopy = container.querySelector('.dh-md-copy')
  assert.ok(codeCopy)
  assert.equal(codeCopy.textContent, '')
  assert.equal(codeCopy.getAttribute('aria-label'), 'Copy')
  assert.equal(codeCopy.getAttribute('title'), 'Copy')
  assert.ok(codeCopy.querySelector('svg'))
})

test('action controls are icon-only with English hover labels and accessible names', async () => {
  const { container } = await renderPanel()
  for (const label of [
    'Chat',
    'Stats',
    'Refresh',
    'New chat',
    'New conversation',
  ]) {
    const button = container.querySelector(`button[aria-label="${label}"]`)
    assert.ok(button, `${label} action exists`)
    assert.equal(button.textContent.trim(), '', `${label} action has no visible text`)
    assert.equal(button.getAttribute('title'), label, `${label} exposes a hover tooltip`)
    assert.equal(button.getAttribute('type'), 'button')
    assert.ok(button.querySelector('svg'), `${label} action renders an icon`)
  }

  for (const button of container.querySelectorAll('.dh-icon-btn')) {
    assert.match(button.getAttribute('aria-label'), /^[\x20-\x7E]+$/, 'icon button has an English label')
    assert.equal(button.getAttribute('title'), button.getAttribute('aria-label'))
    assert.equal(button.textContent.trim(), '')
    assert.ok(button.querySelector('svg'))
  }

  await act(async () => {
    click(container.querySelector('button[aria-label="Stats"]'))
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  for (const label of ['Start gateway', 'Stop gateway', 'Restart gateway']) {
    const button = container.querySelector(`button[aria-label="${label}"]`)
    assert.ok(button, `${label} action exists`)
    assert.equal(button.textContent.trim(), '', `${label} action has no visible text`)
    assert.equal(button.getAttribute('title'), label)
    assert.ok(button.querySelector('svg'))
  }
  await act(async () => {
    click(container.querySelector('button[aria-label="Chat"]'))
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  const alpha = [...container.querySelectorAll('.dh-rail-item:not(.dh-rail-new)')]
    .find((item) => item.textContent.includes('Alpha'))
  assert.ok(alpha)
  await act(async () => {
    click(alpha)
    await new Promise((resolve) => setTimeout(resolve, 70))
  })
  const details = container.querySelector('button[aria-label="Open in sessions"]')
  assert.ok(details)
  await act(async () => {
    click(details)
    await new Promise((resolve) => setTimeout(resolve, 60))
  })
  for (const label of ['Back to list', 'Open in chat', 'Unpin', 'Rename', 'Delete', 'Send']) {
    const button = container.querySelector(`button[aria-label="${label}"]`)
    assert.ok(button, `${label} action exists in the conversation view`)
    assert.equal(button.textContent.trim(), '', `${label} action has no visible text`)
    assert.equal(button.getAttribute('title'), label)
    assert.ok(button.querySelector('svg'))
  }

  await act(async () => {
    click(container.querySelector('button[aria-label="Rename"]'))
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  for (const label of ['Save', 'Cancel']) {
    const button = container.querySelector(`button[aria-label="${label}"]`)
    assert.ok(button, `${label} action exists in the rename row`)
    assert.equal(button.textContent.trim(), '')
    assert.equal(button.getAttribute('title'), label)
    assert.ok(button.querySelector('svg'))
  }
})

test('panel fills the area and the chat follows the DSH conversation layout', () => {
  assert.match(clientSource, /\.dh-root\{[^}]*display:flex;flex-direction:column/)
  assert.match(clientSource, /\.dh-page\{flex:1[^}]*padding:0[^}]*gap:0[^}]*overflow:hidden/)
  assert.doesNotMatch(clientSource, /\.dh-page\{[^}]*max-width/)
  assert.match(clientSource, /\.dh-header\{[^}]*border-bottom:1px solid/)
  assert.match(clientSource, /\.dh-header\{[^}]*min-height:52px[^}]*padding:max\(8px,env\(safe-area-inset-top\)\)/)
  assert.match(clientSource, /@media \(max-width:1024px\), \(pointer:coarse\)/)
  assert.match(clientSource, /env\(safe-area-inset-bottom\)/)
  assert.match(clientSource, /\.dh-chat-layout\{[^}]*border:0[^}]*border-radius:0/)
  assert.match(clientSource, /\.dh-list-page\{[^}]*padding:16px max\(16px,env\(safe-area-inset-right\)\) max\(14px,env\(safe-area-inset-bottom\)\) max\(16px,env\(safe-area-inset-left\)\)/)
  assert.match(clientSource, /\.dh-chat-transcript\{width:100%[^}]*margin:0/)
  assert.doesNotMatch(clientSource, /\.dh-chat-transcript\{[^}]*max-width/)
  assert.match(clientSource, /\.dh-chat-column\{[^}]*max-width:880px[^}]*margin:0 auto/)
  assert.match(clientSource, /\.dh-chat \.dh-composer-wrap\{[^}]*max-width:944px[^}]*margin:0 auto/)
  assert.match(clientSource, /\.dh-chat\[data-phase="hero"\] \.dh-composer-wrap\{[^}]*justify-content:center/)
  assert.match(clientSource, /\.dh-composer\{[^}]*flex-direction:column/)
  assert.match(clientSource, /\.dh-composer-row\{/)
  assert.match(clientSource, /\.dh-composer \.dh-icon-btn\{[^}]*width:32px/)
  assert.match(clientSource, /\.dh-icon-btn:focus-visible\{[^}]*var\(--dsw-alias-brand-primary/)
  assert.ok(clientSource.includes('@container (max-width:900px)'))
  assert.ok(clientSource.includes('.dh-rail-toggle{display:inline-flex}'))
  assert.match(clientSource, /\.dh-rail-list\{[^}]*overflow:auto/)
  assert.match(clientSource, /\.dh-context-menu\{[^}]*max-width:calc\(100vw - 16px\)[^}]*max-height:calc\(100dvh - 16px\)[^}]*overflow:auto/)
  assert.match(clientSource, /\.dh-md-tablewrap\{[^}]*overflow-x:auto/)
  assert.match(clientSource, /\.dh-md-table\{width:max-content;min-width:100%;table-layout:auto\}/)
  assert.match(clientSource, /\.dh-tool-text,\.dh-reasoning pre\{[^}]*overflow-x:auto/)
  assert.match(clientSource, /\.dh-rail-more-btn\{display:inline-flex;width:40px;height:40px\}/)
  assert.match(clientSource, /\.dh-tool-summary,\.dh-reasoning summary\{min-height:40px\}/)
  assert.match(clientSource, /\.dh-input,\.dh-cwd-input,\.dh-rail-search,\.dh-search,\.dh-select\{font-size:16px\}/)
})

test('chat empty state offers prompt suggestions that fill the composer', async () => {
  const initial = payload()
  initial.sessions = []
  initial.listInfo = { total: 0, hasMore: false, sourceLimited: false }
  const { container } = await renderPanel({ initialData: initial })
  assert.equal(container.querySelector('.dh-chat').getAttribute('data-phase'), 'hero')
  assert.ok(container.querySelector('.dh-composer-workspace .dh-cwd-input'))
  assert.ok(container.querySelector('.dh-composer-row .dh-composer-send'))
  assert.equal(container.querySelector('.dh-composer-hint'), null)
  const suggestions = container.querySelectorAll('.dh-suggestion')
  assert.ok(suggestions.length >= 3)
  assert.deepEqual([...suggestions].map((button) => button.textContent.trim()), ['看目录', '看结构', '写测试'])
  for (const button of suggestions) {
    assert.match(button.textContent.trim(), /^[\u4e00-\u9fff]{2,4}$/)
    assert.ok(button.getAttribute('title'))
    assert.equal(button.getAttribute('aria-label'), button.getAttribute('title'))
  }
  await act(async () => {
    click(suggestions[0])
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  assert.equal(container.querySelector('.dh-composer-input').value, suggestions[0].getAttribute('title'))
  assert.equal(container.querySelector('.dh-composer-input').value, '看看当前目录里有什么文件')
})

test('text-bearing clickable controls keep one-word labels across panel states', async () => {
  const { container } = await renderPanel()
  const wait = () => new Promise((resolve) => setTimeout(resolve, 30))
  assertShortClickableLabels(container, 'chat hero')

  await act(async () => {
    click(findButton(container, 'Select conversations'))
    await wait()
  })
  assertShortClickableLabels(container, 'session selection')
  await act(async () => {
    click(findButton(container, 'Exit selection'))
    await wait()
  })

  const alphaItem = [...container.querySelectorAll('.dh-rail-item:not(.dh-rail-new)')]
    .find((item) => item.textContent.includes('Alpha'))
  await act(async () => {
    alphaItem.dispatchEvent(new dom.window.MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 120,
      clientY: 160,
    }))
    await wait()
  })
  assertShortClickableLabels(container, 'session context menu')
  await act(async () => {
    dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wait()
  })

  await act(async () => {
    click(findButton(container, 'Stats'))
    await wait()
  })
  assertShortClickableLabels(container, 'stats')

  await act(async () => {
    click(findButton(container, 'Chat'))
    await wait()
  })
  const alpha = [...container.querySelectorAll('.dh-rail-item:not(.dh-rail-new)')]
    .find((item) => item.textContent.includes('Alpha'))
  await act(async () => {
    click(alpha)
    await wait()
  })
  await act(async () => {
    click(findButton(container, 'Open in sessions'))
    await wait()
  })
  assertShortClickableLabels(container, 'conversation detail')
})

test('chat composer sends with Enter and keeps Shift+Enter for a newline', async () => {
  const initial = payload()
  initial.sessions = []
  initial.listInfo = { total: 0, hasMore: false, sourceLimited: false }
  let sendCount = 0
  const { container, posts } = await renderPanel({
    initialData: initial,
    postHandler: async (body, hostState) => {
      if (body.op !== 'send') return undefined
      sendCount += 1
      const job = {
        id: `job-${sendCount}`,
        kind: 'chat',
        status: 'running',
        sessionId: null,
        resultSessionId: null,
        messagePreview: body.message,
        queuedAt: Date.now(),
        startedAt: Date.now(),
        endedAt: null,
        exitCode: null,
        error: null,
        output: null,
        partialText: '',
        activity: null,
        durationMs: null,
        usage: null,
        tools: [],
      }
      hostState.data = { ...hostState.data, jobs: [job] }
      return { ok: true, status: 200, json: async () => ({ ok: true, job, jobs: [job] }) }
    },
  })
  const textarea = container.querySelector('.dh-chat .dh-composer-input')
  await act(async () => {
    setTextareaValue(textarea, 'enter message')
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  const shiftEnter = new dom.window.KeyboardEvent('keydown', {
    key: 'Enter',
    shiftKey: true,
    bubbles: true,
    cancelable: true,
  })
  await act(async () => {
    textarea.dispatchEvent(shiftEnter)
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  assert.equal(shiftEnter.defaultPrevented, false)
  assert.equal(posts.filter((body) => body.op === 'send').length, 0)

  const composing = new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  Object.defineProperty(composing, 'isComposing', { value: true })
  await act(async () => {
    textarea.dispatchEvent(composing)
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  assert.equal(composing.defaultPrevented, false)
  assert.equal(posts.filter((body) => body.op === 'send').length, 0)

  const enter = new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  await act(async () => {
    textarea.dispatchEvent(enter)
    await new Promise((resolve) => setTimeout(resolve, 60))
  })
  assert.equal(enter.defaultPrevented, true)
  assert.ok(posts.some((body) => body.op === 'send' && body.message === 'enter message'))
  assert.equal(dom.window.document.activeElement, textarea)
})

test('chat queues Enter follow-ups while a turn runs and sends them in order', async () => {
  const sends = []
  const { container, state } = await renderPanel({
    initialData: payload(),
    postHandler: async (body, hostState) => {
      if (body.op !== 'send') return undefined
      sends.push(body)
      const followUp = sends.length > 1
      const job = {
        id: followUp ? `job-${sends.length}` : 'job-first',
        kind: 'chat',
        status: 'running',
        sessionId: body.id ?? null,
        resultSessionId: null,
        messagePreview: body.message,
        queuedAt: Date.now(),
        startedAt: Date.now(),
        endedAt: null,
        exitCode: null,
        error: null,
        output: null,
        partialText: followUp ? '' : 'first partial',
        activity: null,
        durationMs: null,
        usage: null,
        tools: [],
      }
      hostState.data = { ...hostState.data, jobs: [job] }
      return { ok: true, status: 200, json: async () => ({ ok: true, job, jobs: [job] }) }
    },
  })
  const alpha = [...container.querySelectorAll('.dh-rail-item:not(.dh-rail-new)')]
    .find((item) => item.textContent.includes('Alpha'))
  await act(async () => {
    click(alpha)
    await new Promise((resolve) => setTimeout(resolve, 60))
  })

  const textarea = container.querySelector('.dh-chat .dh-composer-input')
  await act(async () => {
    setTextareaValue(textarea, 'first message')
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  await act(async () => {
    click(container.querySelector('.dh-chat .dh-composer .dh-composer-send'))
    await new Promise((resolve) => setTimeout(resolve, 80))
  })
  assert.equal(sends.length, 1)
  assert.ok(container.querySelector('.dh-msg-streaming'))

  await act(async () => {
    setTextareaValue(textarea, 'second message')
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  const enter = new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  await act(async () => {
    textarea.dispatchEvent(enter)
    await new Promise((resolve) => setTimeout(resolve, 60))
  })
  assert.equal(sends.length, 1)
  assert.match(container.querySelector('.dh-msg-queued')?.textContent || '', /second message/)
  assert.equal(textarea.value, '')

  await act(async () => {
    setTextareaValue(textarea, 'third message')
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  const enter2 = new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  await act(async () => {
    textarea.dispatchEvent(enter2)
    await new Promise((resolve) => setTimeout(resolve, 60))
  })
  assert.equal(sends.length, 1)
  assert.equal(container.querySelectorAll('.dh-msg-queued').length, 2)

  state.data = {
    ...state.data,
    jobs: [{
      ...state.data.jobs[0],
      status: 'succeeded',
      resultSessionId: 's1',
      output: 'first done',
      partialText: 'first done',
      endedAt: Date.now(),
      exitCode: 0,
    }],
  }
  await act(async () => {
    click(findButton(container, 'Refresh'))
    await new Promise((resolve) => setTimeout(resolve, 180))
  })
  assert.equal(sends.length, 2)
  assert.equal(sends[1].id, 's1')
  assert.equal(sends[1].message, 'second message')
  assert.match(container.querySelector('.dh-msg-queued')?.textContent || '', /third message/)

  state.data = {
    ...state.data,
    jobs: [{
      ...state.data.jobs[0],
      status: 'succeeded',
      resultSessionId: 's1',
      output: 'second done',
      partialText: 'second done',
      endedAt: Date.now(),
      exitCode: 0,
    }],
  }
  await act(async () => {
    click(findButton(container, 'Refresh'))
    await new Promise((resolve) => setTimeout(resolve, 180))
  })
  assert.equal(sends.length, 3)
  assert.equal(sends[2].id, 's1')
  assert.equal(sends[2].message, 'third message')
  assert.equal(container.querySelector('.dh-msg-queued'), null)
})

test('chat queues a follow-up for a new session and sends it once the session exists', async () => {
  const initial = payload()
  initial.sessions = []
  initial.listInfo = { total: 0, hasMore: false, sourceLimited: false }
  const sends = []
  const { container, state } = await renderPanel({
    initialData: initial,
    postHandler: async (body, hostState) => {
      if (body.op !== 'send') return undefined
      sends.push(body)
      const followUp = sends.length > 1
      const job = {
        id: followUp ? 'job-followup' : 'job-first',
        kind: 'chat',
        status: 'running',
        sessionId: body.id ?? null,
        resultSessionId: null,
        messagePreview: body.message,
        queuedAt: Date.now(),
        startedAt: Date.now(),
        endedAt: null,
        exitCode: null,
        error: null,
        output: null,
        partialText: followUp ? '' : 'Hel',
        activity: null,
        durationMs: null,
        usage: null,
        tools: [],
      }
      hostState.data = { ...hostState.data, jobs: [job] }
      return { ok: true, status: 200, json: async () => ({ ok: true, job, jobs: [job] }) }
    },
  })

  const textarea = container.querySelector('.dh-chat .dh-composer-input')
  await act(async () => {
    setTextareaValue(textarea, 'first message')
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  await act(async () => {
    click(container.querySelector('.dh-chat .dh-composer .dh-composer-send'))
    await new Promise((resolve) => setTimeout(resolve, 80))
  })
  assert.equal(sends.length, 1)
  await act(async () => {
    setTextareaValue(textarea, 'second message')
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  const enter = new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  await act(async () => {
    textarea.dispatchEvent(enter)
    await new Promise((resolve) => setTimeout(resolve, 60))
  })
  assert.equal(sends.length, 1)
  assert.match(container.querySelector('.dh-msg-queued')?.textContent || '', /second message/)

  const created = {
    ...payload().sessions[0],
    id: 's9',
    title: 'Auto session',
    source: 'oneshot',
    preview: 'first message',
    messageCount: 2,
    pinned: false,
    status: 'running',
    lastActivityAt: Date.now(),
  }
  state.details.s9 = {
    ok: true,
    session: created,
    hasMore: false,
    messages: [
      { id: 1, role: 'user', text: 'first message', truncated: false, toolCalls: [], reasoning: null, timestamp: Date.now() - 1000 },
      { id: 2, role: 'assistant', text: 'Hello', truncated: false, toolCalls: [], reasoning: null, timestamp: Date.now() },
    ],
  }
  state.data = {
    ...state.data,
    jobs: [{
      ...state.data.jobs[0],
      status: 'succeeded',
      resultSessionId: 's9',
      output: 'Hello',
      partialText: 'Hello',
      endedAt: Date.now(),
      exitCode: 0,
    }],
    sessions: [created],
    listInfo: { total: 1, hasMore: false, sourceLimited: false },
  }
  await act(async () => {
    click(findButton(container, 'Refresh'))
    await new Promise((resolve) => setTimeout(resolve, 200))
  })
  assert.equal(sends.length, 2)
  assert.equal(sends[1].id, 's9')
  assert.equal(sends[1].message, 'second message')
  assert.equal(container.querySelector('.dh-msg-queued'), null)
  assert.equal(container.querySelector('.dh-chat-title').textContent, 'Auto session')
})
