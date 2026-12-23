/**
 * dsh-hermes-plugin — browser half.
 *
 * A sidebar entry ("Hermes") opening a panel that lists Hermes sessions from
 * `state.db`, reads a conversation's messages, controls the gateway service,
 * and starts new or continued conversations through the Host.
 */
window.__ModuleLoader__.load({
  id: 'dsh-hermes-plugin',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } = React

    const NS = 'dshHermes'
    const PANEL_ID = 'hermes'
    const API = 'api/dsh.hermes'
    let lastChatSessionId = null

    const ZH = {
      'panel.title': 'Hermes',
      'panel.subtitle': '本地 Hermes 网关与对话',
      'panel.loading': '正在读取 Hermes 会话…',
      'panel.loadError': '加载失败：{message}',
      'panel.retry': '重试',
      'panel.refresh': '刷新',
      'panel.newChat': '新对话',
      'panel.updatedAt': '{time} 更新',
      'panel.error': '部分数据不可用：{message}',
      'gateway.title': '网关',
      'gateway.state.running': '运行中',
      'gateway.state.degraded': '有平台异常',
      'gateway.state.stopped': '已停止',
      'gateway.state.failed': '启动失败',
      'gateway.state.starting': '启动中',
      'gateway.state.stopping': '停止中',
      'gateway.state.unknown': '状态未知',
      'gateway.memory': '内存 {value}',
      'gateway.pid': 'PID {value}',
      'gateway.since': '启动于 {value}',
      'gateway.version': '版本 {value}',
      'gateway.activeAgents': '活跃代理 {value}',
      'gateway.noPlatforms': '没有已配置的平台',
      'gateway.platforms': '消息平台',
      'gateway.control': '服务控制',
      'gateway.start': '启动',
      'gateway.stop': '停止',
      'gateway.restart': '重启',
      'gateway.confirmStop': '停止 Hermes 网关会中断所有消息平台接入，继续吗？',
      'gateway.confirmRestart': '重启 Hermes 网关会短暂断开所有消息平台，继续吗？',
      'gateway.busy': '正在执行…',
      'gateway.noControl': '无法在 Host 中控制网关',
      'gateway.serviceUnit': '服务 {value}',
      'sessions.title': '对话',
      'sessions.total': '全部',
      'sessions.running': '进行中',
      'sessions.open': '未结束',
      'sessions.ended': '已结束',
      'sessions.archived': '已归档',
      'sessions.messages': '消息',
      'sessions.tools': '工具调用',
      'usage.title': 'Token 用量',
      'usage.total': '合计',
      'usage.input': '输入',
      'usage.output': '输出',
      'usage.cached': '缓存',
      'usage.cost': '估算成本',
      'models.title': '模型',
      'models.empty': '暂无模型记录',
      'models.sessions': '{count} 个对话',
      'models.tokens': '{value} tokens',
      'filter.searchPlaceholder': '搜索标题、模型、路径或内容摘要…',
      'filter.sourceAll': '全部来源',
      'filter.statusAll': '全部状态',
      'filter.running': '进行中',
      'filter.open': '未结束',
      'filter.ended': '已结束',
      'filter.hideArchived': '隐藏已归档',
      'filter.count': '显示 {shown} / {total}',
      'filter.empty': '没有匹配的对话',
      'filter.emptyHint': '调整搜索、来源或状态筛选，或者开始一个新对话。',
      'session.untitled': '未命名对话',
      'session.previewEmpty': '还没有用户消息',
      'session.pinned': '已置顶',
      'session.archived': '已归档',
      'session.back': '返回列表',
      'session.rename': '重命名',
      'session.renamePrompt': '对话标题',
      'session.renameSave': '保存',
      'session.renameCancel': '取消',
      'session.pin': '置顶',
      'session.unpin': '取消置顶',
      'session.delete': '删除',
      'session.deleteConfirm': '删除对话“{title}”及其全部消息？此操作无法撤销。',
      'session.deleting': '正在删除…',
      'session.busy': '处理中…',
      'session.metaStarted': '开始 {time}',
      'session.metaLastActivity': '最近活动 {time}',
      'session.metaEnded': '结束 {time}',
      'session.metaCwd': '目录',
      'session.metaModel': '模型',
      'session.metaSource': '来源',
      'session.metaMessages': '{count} 条消息',
      'session.metaTools': '{count} 次工具调用',
      'session.metaTokens': '{value} tokens',
      'session.metaCost': '成本 {value}',
      'session.empty': '这个对话还没有可显示的消息',
      'session.loading': '正在读取对话…',
      'session.loadMore': '加载更早的消息',
      'session.loadingMore': '正在加载…',
      'session.status.running': '进行中',
      'session.status.open': '未结束',
      'session.status.ended': '已结束',
      'session.sourceUnknown': '未知来源',
      'message.user': '用户',
      'message.assistant': 'Hermes',
      'message.tool': '工具',
      'message.reasoning': '思考过程',
      'message.toolCalls': '调用工具：{tools}',
      'message.truncated': '内容已截断，仅显示前一部分',
      'message.empty': '（空）',
      'message.steer': '渠道消息',
      'message.internal': '系统通知',
      'composer.placeholder': '给 Hermes 发消息…（Enter 发送，Shift+Enter 换行）',
      'composer.send': '发送',
      'composer.sending': '发送中…',
      'composer.hint': '通过 Hermes CLI 运行；需要人工批准的工具可能无法在无终端环境中执行。',
      'composer.newTitle': '开始新对话',
      'composer.newCwd': '工作目录',
      'composer.newCwdPlaceholder': '留空使用主目录',
      'composer.newHint': '新对话会作为独立的 Hermes 会话创建。',
      'composer.close': '关闭',
      'composer.start': '开始',
      'composer.starting': '正在创建…',
      'composer.sendFailed': '发送失败：{message}',
      'job.title': 'Hermes 任务',
      'job.newChat': '新对话',
      'job.resume': '继续对话',
      'job.statusQueued': '排队中',
      'job.statusRunning': '运行中',
      'job.statusSucceeded': '已完成',
      'job.statusFailed': '失败',
      'job.statusCancelled': '已取消',
      'job.cancel': '取消',
      'job.cancelling': '正在取消…',
      'job.startedAt': '已运行 {time}',
      'job.failedDetail': '任务失败：{message}',
      'job.cancelledDetail': '任务已取消',
      'job.succeededDetail': '任务已完成',
      'job.unknownSession': '会话未就绪',
      'chat.tab': '对话',
      'chat.sessionsTab': '会话',
      'chat.new': '新对话',
      'chat.newHint': '直接输入消息，与 Hermes 对话。第一条消息会创建新的 Hermes 会话。',
      'chat.empty': '直接和 Hermes 对话',
      'chat.emptyHint': '发送第一条消息后，会自动创建并打开新的 Hermes 会话。',
      'chat.streaming': 'Hermes 正在回复…',
      'chat.toolRunning': '正在调用 {name}…',
      'chat.queued': '排队中…',
      'chat.openSession': '在会话中打开',
      'chat.openInChat': '在对话中打开',
      'chat.cwd': '工作目录（可选）',
      'chat.cwdPlaceholder': '留空使用主目录',
      'chat.loadError': '加载对话失败：{message}',
      'chat.loading': '正在读取会话…',
      'common.close': '关闭',
      'common.retry': '重试',
      'common.busy': '处理中…',
      'common.never': '—',
    }

    const EN = {
      'panel.title': 'Hermes',
      'panel.subtitle': 'Local Hermes gateway and conversations',
      'panel.loading': 'Reading Hermes sessions…',
      'panel.loadError': 'Failed to load: {message}',
      'panel.retry': 'Retry',
      'panel.refresh': 'Refresh',
      'panel.newChat': 'New chat',
      'panel.updatedAt': 'Updated {time}',
      'panel.error': 'Some data is unavailable: {message}',
      'gateway.title': 'Gateway',
      'gateway.state.running': 'Running',
      'gateway.state.degraded': 'Platform issue',
      'gateway.state.stopped': 'Stopped',
      'gateway.state.failed': 'Failed',
      'gateway.state.starting': 'Starting',
      'gateway.state.stopping': 'Stopping',
      'gateway.state.unknown': 'Unknown',
      'gateway.memory': 'Memory {value}',
      'gateway.pid': 'PID {value}',
      'gateway.since': 'Started {value}',
      'gateway.version': 'Version {value}',
      'gateway.activeAgents': 'Active agents {value}',
      'gateway.noPlatforms': 'No platforms configured',
      'gateway.platforms': 'Messaging platforms',
      'gateway.control': 'Service control',
      'gateway.start': 'Start',
      'gateway.stop': 'Stop',
      'gateway.restart': 'Restart',
      'gateway.confirmStop': 'Stopping the Hermes gateway disconnects every messaging platform. Continue?',
      'gateway.confirmRestart': 'Restarting the Hermes gateway briefly disconnects every messaging platform. Continue?',
      'gateway.busy': 'Working…',
      'gateway.noControl': 'The gateway cannot be controlled from the Host',
      'gateway.serviceUnit': 'Service {value}',
      'sessions.title': 'Conversations',
      'sessions.total': 'Total',
      'sessions.running': 'Running',
      'sessions.open': 'Open',
      'sessions.ended': 'Ended',
      'sessions.archived': 'Archived',
      'sessions.messages': 'Messages',
      'sessions.tools': 'Tool calls',
      'usage.title': 'Token usage',
      'usage.total': 'Total',
      'usage.input': 'Input',
      'usage.output': 'Output',
      'usage.cached': 'Cached',
      'usage.cost': 'Est. cost',
      'models.title': 'Models',
      'models.empty': 'No model records',
      'models.sessions': '{count} conversations',
      'models.tokens': '{value} tokens',
      'filter.searchPlaceholder': 'Search title, model, path or message preview…',
      'filter.sourceAll': 'All sources',
      'filter.statusAll': 'All statuses',
      'filter.running': 'Running',
      'filter.open': 'Open',
      'filter.ended': 'Ended',
      'filter.hideArchived': 'Hide archived',
      'filter.count': 'Showing {shown} / {total}',
      'filter.empty': 'No matching conversations',
      'filter.emptyHint': 'Adjust the search, source or status filter, or start a new conversation.',
      'session.untitled': 'Untitled conversation',
      'session.previewEmpty': 'No user message yet',
      'session.pinned': 'Pinned',
      'session.archived': 'Archived',
      'session.back': 'Back to list',
      'session.rename': 'Rename',
      'session.renamePrompt': 'Conversation title',
      'session.renameSave': 'Save',
      'session.renameCancel': 'Cancel',
      'session.pin': 'Pin',
      'session.unpin': 'Unpin',
      'session.delete': 'Delete',
      'session.deleteConfirm': 'Delete conversation “{title}” and all its messages? This cannot be undone.',
      'session.deleting': 'Deleting…',
      'session.busy': 'Working…',
      'session.metaStarted': 'Started {time}',
      'session.metaLastActivity': 'Last activity {time}',
      'session.metaEnded': 'Ended {time}',
      'session.metaCwd': 'Directory',
      'session.metaModel': 'Model',
      'session.metaSource': 'Source',
      'session.metaMessages': '{count} messages',
      'session.metaTools': '{count} tool calls',
      'session.metaTokens': '{value} tokens',
      'session.metaCost': 'Cost {value}',
      'session.empty': 'This conversation has no displayable messages yet',
      'session.loading': 'Reading conversation…',
      'session.loadMore': 'Load earlier messages',
      'session.loadingMore': 'Loading…',
      'session.status.running': 'Running',
      'session.status.open': 'Open',
      'session.status.ended': 'Ended',
      'session.sourceUnknown': 'Unknown source',
      'message.user': 'User',
      'message.assistant': 'Hermes',
      'message.tool': 'Tool',
      'message.reasoning': 'Reasoning',
      'message.toolCalls': 'Tool calls: {tools}',
      'message.truncated': 'Content was truncated to the first part',
      'message.empty': '(empty)',
      'message.steer': 'Channel message',
      'message.internal': 'System notice',
      'composer.placeholder': 'Message Hermes… (Enter to send, Shift+Enter for a newline)',
      'composer.send': 'Send',
      'composer.sending': 'Sending…',
      'composer.hint': 'Runs through the Hermes CLI; tools that need interactive approval may not run without a terminal.',
      'composer.newTitle': 'Start a new conversation',
      'composer.newCwd': 'Working directory',
      'composer.newCwdPlaceholder': 'Empty uses the home directory',
      'composer.newHint': 'The new conversation is created as its own Hermes session.',
      'composer.close': 'Close',
      'composer.start': 'Start',
      'composer.starting': 'Creating…',
      'composer.sendFailed': 'Send failed: {message}',
      'job.title': 'Hermes jobs',
      'job.newChat': 'New conversation',
      'job.resume': 'Continue conversation',
      'job.statusQueued': 'Queued',
      'job.statusRunning': 'Running',
      'job.statusSucceeded': 'Completed',
      'job.statusFailed': 'Failed',
      'job.statusCancelled': 'Cancelled',
      'job.cancel': 'Cancel',
      'job.cancelling': 'Cancelling…',
      'job.startedAt': 'Running for {time}',
      'job.failedDetail': 'Job failed: {message}',
      'job.cancelledDetail': 'Job cancelled',
      'job.succeededDetail': 'Job completed',
      'job.unknownSession': 'Session not ready',
      'chat.tab': 'Chat',
      'chat.sessionsTab': 'Sessions',
      'chat.new': 'New conversation',
      'chat.newHint': 'Type a message to talk to Hermes directly. The first message creates a new Hermes session.',
      'chat.empty': 'Talk directly to Hermes',
      'chat.emptyHint': 'Sending the first message creates and opens a new Hermes session automatically.',
      'chat.streaming': 'Hermes is replying…',
      'chat.toolRunning': 'Running {name}…',
      'chat.queued': 'Queued…',
      'chat.openSession': 'Open in sessions',
      'chat.openInChat': 'Open in chat',
      'chat.cwd': 'Working directory (optional)',
      'chat.cwdPlaceholder': 'Empty uses the home directory',
      'chat.loadError': 'Failed to load conversation: {message}',
      'chat.loading': 'Reading conversation…',
      'common.close': 'Close',
      'common.retry': 'Retry',
      'common.busy': 'Working…',
      'common.never': '—',
    }

    const STATE_TONE = {
      running: 'success',
      degraded: 'warn',
      stopped: 'muted',
      failed: 'error',
      starting: 'brand',
      stopping: 'warn',
      unknown: 'muted',
    }

    const STATUS_TONE = {
      running: 'brand',
      open: 'warn',
      ended: 'muted',
    }

    function makeT(t) {
      return (key, params) => {
        let text = t(key)
        if (params) {
          for (const [name, value] of Object.entries(params)) {
            text = text.replaceAll(`{${name}}`, String(value))
          }
        }
        return text
      }
    }

    async function fetchSnapshot() {
      const response = await fetch(`${API}?limit=200&archived=include`, {
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok || !payload || payload.ok === false) {
        throw new Error((payload && payload.error) || `HTTP ${response.status}`)
      }
      return payload
    }

    async function postOp(body) {
      const response = await fetch(API, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok || !payload || payload.ok === false) {
        throw new Error((payload && payload.error) || `HTTP ${response.status}`)
      }
      return payload
    }

    const EMPTY_DATA = {
      ok: true,
      generatedAt: 0,
      home: '',
      sessions: [],
      overview: null,
      listInfo: { total: 0, hasMore: false, sourceLimited: false },
      gateway: { state: 'unknown', platforms: [] },
      jobs: [],
      error: null,
    }

    function createHermesSource() {
      let state = { status: 'idle', data: EMPTY_DATA, error: null }
      const listeners = new Set()
      let inflight = null

      function setState(patch) {
        state = { ...state, ...patch }
        for (const listener of [...listeners]) listener()
      }

      function load() {
        if (inflight) return inflight
        if (state.status === 'idle') setState({ status: 'loading' })
        inflight = (async () => {
          try {
            const data = await fetchSnapshot()
            setState({ status: 'ready', data, error: null })
          } catch (error) {
            setState({
              status: state.data.generatedAt ? 'ready' : 'error',
              error: error instanceof Error ? error.message : String(error),
            })
          } finally {
            inflight = null
          }
        })()
        return inflight
      }

      return {
        subscribe(listener) {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        getSnapshot() {
          return state
        },
        load,
      }
    }

    function compactNumber(value) {
      const number = Number(value)
      if (!Number.isFinite(number) || number === 0) return '0'
      const abs = Math.abs(number)
      if (abs >= 1e9) return `${(number / 1e9).toFixed(1).replace(/\.0$/, '')}B`
      if (abs >= 1e6) return `${(number / 1e6).toFixed(1).replace(/\.0$/, '')}M`
      if (abs >= 1e3) return `${(number / 1e3).toFixed(1).replace(/\.0$/, '')}K`
      return String(number)
    }

    function fullNumber(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) return '0'
      return number.toLocaleString('en-US')
    }

    function formatTime(ts) {
      if (typeof ts !== 'number' || !Number.isFinite(ts)) return '—'
      const date = new Date(ts)
      const now = new Date()
      const pad = (value) => String(value).padStart(2, '0')
      const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}`
      if (date.toDateString() === now.toDateString()) return clock
      if (date.getFullYear() === now.getFullYear()) {
        return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${clock}`
      }
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${clock}`
    }

    function formatDuration(ms) {
      const total = Math.max(0, Math.floor(Number(ms) / 1000))
      if (!Number.isFinite(total)) return '0s'
      const hours = Math.floor(total / 3600)
      const minutes = Math.floor((total % 3600) / 60)
      const seconds = total % 60
      if (hours > 0) return `${hours}h ${minutes}m`
      if (minutes > 0) return `${minutes}m ${seconds}s`
      return `${seconds}s`
    }

    function formatBytes(value) {
      const number = Number(value)
      if (!Number.isFinite(number) || number <= 0) return '—'
      if (number >= 1024 ** 3) return `${(number / 1024 ** 3).toFixed(1)} GB`
      if (number >= 1024 ** 2) return `${(number / 1024 ** 2).toFixed(1)} MB`
      return `${Math.round(number / 1024)} KB`
    }

    function formatCost(value) {
      const number = Number(value)
      if (!Number.isFinite(number) || number <= 0) return '—'
      if (number < 0.01) return `$${number.toFixed(4)}`
      return `$${number.toFixed(2)}`
    }

    function shortText(value, max) {
      const text = String(value || '').replace(/\s+/g, ' ').trim()
      return text.length > max ? `${text.slice(0, max)}…` : text
    }

    function sessionTitle(session, tt) {
      return session.title || shortText(session.preview, 64) || tt('session.untitled')
    }

    function Icon({ size = 16, children, viewBox = '0 0 16 16', className }) {
      const viewBoxSize = Number(String(viewBox).trim().split(/\s+/)[2]) || 16
      const strokeWidth = size > 0 ? Math.max(1, (1.4 * viewBoxSize) / size) : 1.4
      return h('svg', {
        width: size,
        height: size,
        viewBox,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        className,
      }, children)
    }

    function IconHermes({ size = 16 }) {
      return h(Icon, { size, viewBox: '0 0 36 36' },
        h('path', { d: 'M9.2 8h17.6A4.8 4.8 0 0 1 31.6 12.8v8.4a4.8 4.8 0 0 1-4.8 4.8h-5.7L15.7 30v-4H9.2a4.8 4.8 0 0 1-4.8-4.8v-8.4A4.8 4.8 0 0 1 9.2 8Z' }),
        h('path', { d: 'M10.6 15.1 12.7 13.6c2-1.3 4.2-1.7 6.4-1.2-1.9.8-3.4 2-4.5 3.4l-2.9.3Z' }),
        h('path', { d: 'M10.6 19.2 12.7 17.7c2-1.3 4.2-1.7 6.4-1.2-1.9.8-3.4 2-4.5 3.4l-2.9.3Z' }),
        h('circle', { cx: 17, cy: 22.1, r: 1.1, fill: 'currentColor', stroke: 'none' }),
        h('circle', { cx: 21.5, cy: 22.1, r: 1.1, fill: 'currentColor', stroke: 'none' }),
        h('circle', { cx: 26, cy: 22.1, r: 1.1, fill: 'currentColor', stroke: 'none' }))
    }

    function IconSearch({ size }) {
      return h(Icon, { size }, h('circle', { cx: 7, cy: 7, r: 4.25 }), h('path', { d: 'M10.25 10.25 13.5 13.5' }))
    }

    function IconRefresh({ size }) {
      return h(Icon, { size },
        h('path', { d: 'M13.2 6.2A5.7 5.7 0 1 0 13.6 10' }),
        h('path', { d: 'M13.4 2.6v3.8h-3.8' }))
    }

    function IconPlus({ size }) {
      return h(Icon, { size }, h('path', { d: 'M8 3.2v9.6M3.2 8h9.6' }))
    }

    function IconBack({ size }) {
      return h(Icon, { size }, h('path', { d: 'M9.8 3.4 4.8 8l5 4.6' }))
    }

    function IconPin({ size }) {
      return h(Icon, { size },
        h('path', { d: 'M6.2 2.6h3.6l-.4 3 2.1 2.2H4.5l2.1-2.2-.4-3Z' }),
        h('path', { d: 'M8 7.8v5.6' }))
    }

    function IconTrash({ size }) {
      return h(Icon, { size },
        h('path', { d: 'M3.2 4.6h9.6M6.2 4.6V3.2h3.6v1.4M4.6 4.6l.6 8.2h5.6l.6-8.2' }),
        h('path', { d: 'M6.7 7v3.2M9.3 7v3.2' }))
    }

    function IconPencil({ size }) {
      return h(Icon, { size },
        h('path', { d: 'M3 13l.4-2.8L10.6 3l2.4 2.4-7.2 7.2L3 13Z' }),
        h('path', { d: 'M9.4 4.2 11.8 6.6' }))
    }

    function IconClock({ size }) {
      return h(Icon, { size }, h('circle', { cx: 8, cy: 8, r: 5.75 }), h('path', { d: 'M8 4.75V8l2.25 1.5' }))
    }

    function IconMessage({ size }) {
      return h(Icon, { size },
        h('path', { d: 'M3 4.6h10v6.8H7.2L4.8 13v-1.6H3V4.6Z' }))
    }

    function IconModels({ size }) {
      return h(Icon, { size },
        h('path', { d: 'M8 2.25 13.25 5.1 8 7.95 2.75 5.1 8 2.25Z' }),
        h('path', { d: 'M2.75 7.75 8 10.6l5.25-2.85' }),
        h('path', { d: 'M2.75 10.35 8 13.2l5.25-2.85' }))
    }

    function IconStop({ size }) {
      return h(Icon, { size }, h('rect', { x: 4, y: 4, width: 8, height: 8, rx: 1.4 }))
    }

    function IconPlay({ size }) {
      return h(Icon, { size }, h('path', { d: 'M5 3.4 12 8l-7 4.6V3.4Z' }))
    }

    function IconClose({ size }) {
      return h(Icon, { size }, h('path', { d: 'M4 4l8 8M12 4l-8 8' }))
    }

    function Pill({ tone = 'muted', children, title }) {
      return h('span', { className: 'dh-pill', 'data-tone': tone, title }, children)
    }

    function GatewayCard({ gateway, busy, error, onControl, tt }) {
      const state = gateway?.state || 'unknown'
      const tone = STATE_TONE[state] || 'muted'
      const canControl = gateway?.controllable !== false
      const running = state === 'running' || state === 'degraded'
      return h('div', { className: 'dh-card dh-gateway-card' },
        h('div', { className: 'dh-card-head' },
          h('span', { className: 'dh-card-title' }, tt('gateway.title')),
          h('span', { className: 'dh-state-line', 'data-tone': tone },
            h('span', { className: 'dh-dot', 'data-tone': tone }),
            tt(`gateway.state.${state}`))),
        h('div', { className: 'dh-platforms' },
          (gateway?.platforms || []).length === 0
            ? h('span', { className: 'dh-muted' }, tt('gateway.noPlatforms'))
            : (gateway.platforms || []).map((platform) => h(Pill, {
                key: platform.name,
                tone: ['connected', 'ready', 'ok'].includes(platform.state) ? 'success' : 'warn',
                title: platform.error || platform.name,
              }, `${platform.name} · ${platform.state}`))),
        h('div', { className: 'dh-gateway-meta' },
          gateway?.pid ? h('span', null, tt('gateway.pid', { value: gateway.pid })) : null,
          gateway?.memoryBytes ? h('span', null, tt('gateway.memory', { value: formatBytes(gateway.memoryBytes) })) : null,
          gateway?.activeAgents ? h('span', null, tt('gateway.activeAgents', { value: gateway.activeAgents })) : null,
          gateway?.version ? h('span', null, tt('gateway.version', { value: gateway.version })) : null,
          gateway?.since ? h('span', null, tt('gateway.since', { value: typeof gateway.since === 'string' ? gateway.since : formatTime(gateway.since) })) : null,
          gateway?.serviceUnit ? h('span', { className: 'dh-muted' }, tt('gateway.serviceUnit', { value: gateway.serviceUnit })) : null),
        canControl
          ? h('div', { className: 'dh-gateway-actions' },
              h('button', {
                type: 'button',
                className: 'dh-btn',
                disabled: busy || running,
                onClick: () => onControl('start'),
              }, h(IconPlay, { size: 13 }), tt('gateway.start')),
              h('button', {
                type: 'button',
                className: 'dh-btn',
                disabled: busy || !running,
                onClick: () => onControl('stop'),
              }, h(IconStop, { size: 13 }), tt('gateway.stop')),
              h('button', {
                type: 'button',
                className: 'dh-btn',
                disabled: busy || state === 'unknown',
                onClick: () => onControl('restart'),
              }, h(IconRefresh, { size: 13 }), busy ? tt('gateway.busy') : tt('gateway.restart')))
          : h('span', { className: 'dh-muted' }, tt('gateway.noControl')),
        error ? h('div', { className: 'dh-inline-error', role: 'status' }, error) : null)
    }

    function StatCard({ title, value, foot, icon }) {
      return h('div', { className: 'dh-card dh-stat' },
        h('div', { className: 'dh-card-head' },
          h('span', { className: 'dh-card-title' }, title),
          icon ? h('span', { className: 'dh-card-icon' }, icon) : null),
        h('div', { className: 'dh-stat-value' }, value),
        h('div', { className: 'dh-stat-foot' }, foot))
    }

    function Overview({ data, gatewayBusy, gatewayError, onGateway, tt }) {
      const overview = data.overview
      const total = overview?.totalSessions ?? 0
      const running = overview?.runningSessions ?? 0
      const open = overview?.openSessions ?? 0
      const archived = overview?.archivedSessions ?? 0
      const tokens = overview?.tokens ?? { total: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }
      const models = overview?.models ?? []
      return h('div', { className: 'dh-overview' },
        h(GatewayCard, { gateway: data.gateway, busy: gatewayBusy, error: gatewayError, onControl: onGateway, tt }),
        h(StatCard, {
          title: tt('sessions.title'),
          value: h(React.Fragment, null,
            String(total),
            h('small', null, `${running} ${tt('sessions.running')}`)),
          icon: h(IconMessage, { size: 15 }),
          foot: h(React.Fragment, null,
            h('span', null, `${tt('sessions.running')} `, h('b', null, running)),
            h('span', null, `${tt('sessions.open')} `, h('b', null, open)),
            h('span', null, `${tt('sessions.archived')} `, h('b', null, archived))),
        }),
        h(StatCard, {
          title: tt('usage.title'),
          value: h(React.Fragment, null,
            compactNumber(tokens.total),
            h('small', null, 'tokens')),
          icon: h(IconModels, { size: 15 }),
          foot: h(React.Fragment, null,
            h('span', null, `${tt('usage.input')} `, h('b', null, compactNumber(tokens.input))),
            h('span', null, `${tt('usage.output')} `, h('b', null, compactNumber(tokens.output))),
            h('span', null, `${tt('usage.cached')} `, h('b', null, compactNumber(tokens.cacheRead + tokens.cacheWrite))),
            overview?.costUsd ? h('span', null, `${tt('usage.cost')} `, h('b', null, formatCost(overview.costUsd))) : null),
        }),
        h('div', { className: 'dh-card dh-models-card' },
          h('div', { className: 'dh-card-head' },
            h('span', { className: 'dh-card-title' }, tt('models.title')),
            h('span', { className: 'dh-muted' }, String(models.length))),
          models.length === 0
            ? h('div', { className: 'dh-muted' }, tt('models.empty'))
            : models.slice(0, 4).map((model) => h('div', { className: 'dh-model-row', key: model.model },
                h('span', { className: 'dh-model-name', title: model.model }, model.model),
                h('span', { className: 'dh-model-val' }, compactNumber(model.total)))),
          models.length > 0
            ? h('div', { className: 'dh-model-foot' },
                h('span', null, tt('sessions.messages'), ' ', h('b', null, fullNumber(overview?.totalMessages))),
                h('span', null, tt('sessions.tools'), ' ', h('b', null, fullNumber(overview?.totalToolCalls))))
            : null)
      )
    }

    function JobsBanner({ jobs, onCancel, tt, cancellingIds }) {
      const active = (jobs || []).filter((job) => job.status === 'queued' || job.status === 'running')
      if (active.length === 0) return null
      return h('div', { className: 'dh-jobs' },
        active.map((job) => h('div', { className: 'dh-job', key: job.id, 'data-status': job.status },
          h('span', { className: 'dh-job-state' },
            h('span', { className: 'dh-dot', 'data-tone': job.status === 'running' ? 'brand' : 'warn' }),
            job.status === 'running' ? tt('job.statusRunning') : tt('job.statusQueued')),
          h('span', { className: 'dh-job-kind' }, job.sessionId ? tt('job.resume') : tt('job.newChat')),
          h('span', { className: 'dh-job-preview', title: job.messagePreview }, job.messagePreview),
          job.startedAt ? h('span', { className: 'dh-muted' }, tt('job.startedAt', { time: formatDuration(Date.now() - job.startedAt) })) : null,
          h('button', {
            type: 'button',
            className: 'dh-btn dh-btn-small',
            disabled: Boolean(cancellingIds[job.id]),
            onClick: () => onCancel(job.id),
          }, cancellingIds[job.id] ? tt('job.cancelling') : tt('job.cancel')))))
    }

    function MessageRow({ message, tt }) {
      if (message.role === 'tool') {
        return h('details', { className: 'dh-msg dh-tool' },
          h('summary', { className: 'dh-tool-summary' },
            h('span', { className: 'dh-role' }, tt('message.tool')),
            message.toolName ? h('code', { className: 'dh-tool-name' }, message.toolName) : null,
            h('span', { className: 'dh-muted' }, formatTime(message.timestamp))),
          h('pre', { className: 'dh-tool-text' }, message.text || tt('message.empty')))
      }
      const roleLabel = message.role === 'user' ? tt('message.user') : tt('message.assistant')
      const kindLabel = message.displayKind === 'steer'
        ? tt('message.steer')
        : message.displayKind === 'internal_notification' ? tt('message.internal') : null
      return h('article', {
        className: `dh-msg dh-msg-${message.role}`,
        'data-kind': message.displayKind || undefined,
      },
      h('div', { className: 'dh-msg-head' },
        h('span', { className: 'dh-role' }, roleLabel),
        kindLabel ? h('span', { className: 'dh-kind' }, kindLabel) : null,
        h('span', { className: 'dh-muted' }, formatTime(message.timestamp))),
      message.toolCalls?.length
        ? h('div', { className: 'dh-toolcalls' }, tt('message.toolCalls', { tools: message.toolCalls.join(', ') }))
        : null,
      message.text
        ? h('div', { className: 'dh-text' }, message.text)
        : (message.toolCalls?.length ? null : h('div', { className: 'dh-muted' }, tt('message.empty'))),
      message.reasoning
        ? h('details', { className: 'dh-reasoning' },
            h('summary', null, tt('message.reasoning')),
            h('pre', null, message.reasoning))
        : null,
      message.truncated ? h('div', { className: 'dh-muted dh-small' }, tt('message.truncated')) : null)
    }

    function ChatView({
      sessionId,
      jobId,
      setJobId,
      pendingText,
      setPendingText,
      cwd,
      setCwd,
      jobs,
      source,
      notice,
      clearNotice,
      tt,
      onOpenSession,
    }) {
      const [detail, setDetail] = useState({
        id: sessionId,
        session: null,
        messages: [],
        hasMore: false,
        loading: Boolean(sessionId),
        error: null,
      })
      const [draft, setDraft] = useState('')
      const [sending, setSending] = useState(false)
      const [sendError, setSendError] = useState(null)
      const [loadingEarlier, setLoadingEarlier] = useState(false)
      const scrollRef = useRef(null)
      const atBottomRef = useRef(true)
      const pendingPrependRef = useRef(null)

      const activeJob = useMemo(() => {
        const list = jobs || []
        if (jobId) {
          const tracked = list.find((job) => job.id === jobId)
          if (tracked && (tracked.status === 'queued' || tracked.status === 'running')) return tracked
        }
        if (sessionId) {
          return list.find((job) => (job.status === 'queued' || job.status === 'running') && job.sessionId === sessionId) || null
        }
        return null
      }, [jobs, jobId, sessionId])
      const busy = Boolean(activeJob)
      const activeJobKey = activeJob?.id ?? null
      const previousJobKeyRef = useRef(activeJobKey)

      const loadLatest = useCallback(async () => {
        if (!sessionId) return
        try {
          const payload = await postOp({ op: 'session', id: sessionId, limit: 80 })
          setDetail((previous) => {
            if (previous.id !== sessionId || previous.messages.length === 0) {
              return {
                id: sessionId,
                session: payload.session,
                messages: payload.messages,
                hasMore: payload.hasMore,
                loading: false,
                error: null,
              }
            }
            const merged = new Map(previous.messages.map((message) => [message.id, message]))
            for (const message of payload.messages) merged.set(message.id, message)
            return {
              ...previous,
              session: payload.session,
              messages: [...merged.values()].sort((a, b) => a.id - b.id),
              hasMore: previous.hasMore,
              loading: false,
              error: null,
            }
          })
        } catch (caught) {
          setDetail((previous) => ({
            ...previous,
            loading: false,
            error: caught instanceof Error ? caught.message : String(caught),
          }))
        }
      }, [sessionId])

      useEffect(() => {
        atBottomRef.current = true
        pendingPrependRef.current = null
        if (!sessionId) {
          setDetail({ id: null, session: null, messages: [], hasMore: false, loading: false, error: null })
          return
        }
        setDetail({ id: sessionId, session: null, messages: [], hasMore: false, loading: true, error: null })
        void loadLatest()
      }, [sessionId, loadLatest])

      useEffect(() => {
        if (!sessionId) return
        const interval = activeJobKey ? 2500 : 5000
        const timer = setInterval(() => {
          if (!document.hidden) void loadLatest()
        }, interval)
        return () => clearInterval(timer)
      }, [sessionId, activeJobKey, loadLatest])

      useEffect(() => {
        const previous = previousJobKeyRef.current
        previousJobKeyRef.current = activeJobKey
        if (previous && !activeJobKey && sessionId) void loadLatest()
      }, [activeJobKey, sessionId, loadLatest])

      useEffect(() => {
        if (!pendingText || jobId || !sessionId) return
        if (detail.id !== sessionId || detail.loading) return
        if (detail.messages.length > 0) setPendingText(null)
      }, [pendingText, jobId, sessionId, detail.id, detail.loading, detail.messages.length, setPendingText])

      useEffect(() => {
        const element = scrollRef.current
        if (!element || detail.loading) return
        const marker = pendingPrependRef.current
        if (marker) {
          pendingPrependRef.current = null
          window.requestAnimationFrame(() => {
            const current = scrollRef.current
            if (current) current.scrollTop = marker.top + (current.scrollHeight - marker.height)
          })
          return
        }
        if (atBottomRef.current) element.scrollTop = element.scrollHeight
      }, [detail.loading, detail.messages.length, activeJob?.partialText, pendingText])

      const loadEarlier = async () => {
        if (!sessionId || loadingEarlier || !detail.messages.length) return
        const element = scrollRef.current
        pendingPrependRef.current = element
          ? { height: element.scrollHeight, top: element.scrollTop }
          : { height: 0, top: 0 }
        setLoadingEarlier(true)
        setSendError(null)
        try {
          const oldest = detail.messages[0].id
          const payload = await postOp({ op: 'session', id: sessionId, limit: 80, before: oldest })
          setDetail((previous) => {
            const merged = new Map(previous.messages.map((message) => [message.id, message]))
            for (const message of payload.messages) merged.set(message.id, message)
            return {
              ...previous,
              session: payload.session ?? previous.session,
              messages: [...merged.values()].sort((a, b) => a.id - b.id),
              hasMore: payload.hasMore,
              error: null,
            }
          })
        } catch (caught) {
          pendingPrependRef.current = null
          setSendError(caught instanceof Error ? caught.message : String(caught))
        } finally {
          setLoadingEarlier(false)
        }
      }

      const send = async () => {
        const message = draft
        if (!message.trim() || sending || busy) return
        setSending(true)
        setSendError(null)
        clearNotice?.()
        try {
          const body = sessionId
            ? { op: 'send', id: sessionId, message }
            : { op: 'send', message, cwd: cwd.trim() || undefined }
          const payload = await postOp(body)
          setDraft('')
          if (!sessionId) setCwd('')
          setPendingText(message)
          setJobId(payload.job.id)
          atBottomRef.current = true
          await source.load()
        } catch (caught) {
          setSendError(tt('composer.sendFailed', { message: caught instanceof Error ? caught.message : String(caught) }))
        } finally {
          setSending(false)
        }
      }

      const cancel = async () => {
        if (!activeJob) return
        try {
          await postOp({ op: 'cancel', jobId: activeJob.id })
          await source.load()
        } catch (caught) {
          setSendError(caught instanceof Error ? caught.message : String(caught))
        }
      }

      const session = detail.session
      const sessionLabel = session ? sessionTitle(session, tt) : tt('chat.new')
      const pendingStored = Boolean(pendingText) && detail.messages.some((message, index) => (
        message.role === 'user'
        && message.text.trim() === pendingText.trim()
        && index >= detail.messages.length - 8
      ))
      const showPending = Boolean(pendingText) && !pendingStored
      const hasContent = detail.messages.length > 0 || showPending || Boolean(activeJob)
      const contextLine = session
        ? [session.source || tt('session.sourceUnknown'), session.model, tt(`session.status.${session.status}`)].filter(Boolean).join(' · ')
        : tt('chat.newHint')
      const streamingLabel = activeJob
        ? activeJob.status === 'queued'
          ? tt('chat.queued')
          : activeJob.activity
            ? tt('chat.toolRunning', { name: activeJob.activity })
            : tt('chat.streaming')
        : ''

      return h('div', { className: 'dh-chat' },
        h('div', { className: 'dh-chat-head' },
          h('div', { className: 'dh-chat-title-wrap' },
            h('div', { className: 'dh-chat-title' }, sessionLabel),
            h('div', { className: 'dh-chat-sub' }, contextLine)),
          session
            ? h('button', {
                type: 'button',
                className: 'dh-btn dh-btn-small',
                onClick: () => onOpenSession?.(session.id),
              }, h(IconMessage, { size: 13 }), tt('chat.openSession'))
            : null),
        h('div', {
          className: 'dh-transcript dh-chat-transcript',
          ref: scrollRef,
          onScroll: (event) => {
            const element = event.currentTarget
            atBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 48
          },
        },
        sessionId && detail.loading && !session
          ? h('div', { className: 'dh-empty' }, tt('chat.loading'))
          : null,
        detail.error
          ? h('div', { className: 'dh-inline-error', role: 'status' },
              tt('chat.loadError', { message: detail.error }),
              ' ',
              h('button', { type: 'button', className: 'dh-btn dh-btn-small', onClick: () => void loadLatest() }, tt('common.retry')))
          : null,
        !hasContent && !detail.loading && !detail.error
          ? h('div', { className: 'dh-empty' },
              h('span', { className: 'dh-empty-icon', 'aria-hidden': 'true' }, h(IconHermes, { size: 28 })),
              h('span', null, sessionId ? tt('session.empty') : tt('chat.empty')),
              sessionId ? null : h('span', { className: 'dh-small' }, tt('chat.emptyHint')))
          : null,
        detail.messages.map((message) => h(MessageRow, { key: message.id, message, tt })),
        showPending
          ? h('article', { className: 'dh-msg dh-msg-user dh-msg-pending' },
              h('div', { className: 'dh-msg-head' },
                h('span', { className: 'dh-role' }, tt('message.user')),
                h('span', { className: 'dh-muted' }, busy ? tt('chat.queued') : '')),
              h('div', { className: 'dh-text' }, pendingText))
          : null,
        activeJob
          ? h('article', { className: 'dh-msg dh-msg-assistant dh-msg-streaming' },
              h('div', { className: 'dh-msg-head' },
                h('span', { className: 'dh-role' }, tt('message.assistant')),
                h('span', { className: 'dh-kind' }, streamingLabel),
                h('button', { type: 'button', className: 'dh-btn dh-btn-small dh-stream-cancel', onClick: () => void cancel() }, tt('job.cancel'))),
              activeJob.partialText
                ? h('div', { className: 'dh-text' }, activeJob.partialText, h('span', { className: 'dh-stream-cursor', 'aria-hidden': 'true' }))
                : h('div', { className: 'dh-typing', 'aria-label': streamingLabel },
                    h('span'), h('span'), h('span')))
          : null,
        detail.hasMore
          ? h('button', {
              type: 'button',
              className: 'dh-btn dh-load-more',
              disabled: loadingEarlier,
              onClick: loadEarlier,
            }, loadingEarlier ? tt('session.loadingMore') : tt('session.loadMore'))
          : null),
        h('div', { className: 'dh-composer-wrap' },
          notice ? h('div', { className: 'dh-inline-error', role: 'alert' }, notice) : null,
          sendError ? h('div', { className: 'dh-inline-error', role: 'alert' }, sendError) : null,
          !sessionId
            ? h('label', { className: 'dh-chat-cwd' },
                h('span', { className: 'dh-muted dh-small' }, tt('chat.cwd')),
                h('input', {
                  className: 'dh-input',
                  value: cwd,
                  placeholder: tt('chat.cwdPlaceholder'),
                  disabled: sending || busy,
                  onChange: (event) => setCwd(event.target.value),
                }))
            : null,
          h('div', { className: 'dh-composer' },
            h('textarea', {
              className: 'dh-textarea dh-composer-input',
              rows: 2,
              value: draft,
              placeholder: busy ? tt('chat.streaming') : tt('composer.placeholder'),
              disabled: sending || busy,
              onChange: (event) => setDraft(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !event.nativeEvent?.isComposing) {
                  event.preventDefault()
                  void send()
                }
              },
            }),
            h('button', {
              type: 'button',
              className: 'dh-btn dh-btn-primary',
              disabled: sending || busy || !draft.trim(),
              onClick: () => void send(),
            }, sending ? tt('composer.sending') : tt('composer.send'))),
          h('div', { className: 'dh-muted dh-small dh-composer-hint' }, tt('composer.hint'))))
    }

    function SessionView({ id, source, jobs, tt, onBack, onDeleted, onRefreshList, onOpenChat }) {
      const [detail, setDetail] = useState({ id, session: null, messages: [], hasMore: false, loading: true, error: null })
      const [text, setText] = useState('')
      const [sendBusy, setSendBusy] = useState(false)
      const [sendError, setSendError] = useState(null)
      const [actionError, setActionError] = useState(null)
      const [busyAction, setBusyAction] = useState(null)
      const [editingTitle, setEditingTitle] = useState(false)
      const [titleDraft, setTitleDraft] = useState('')
      const [loadingEarlier, setLoadingEarlier] = useState(false)
      const scrollRef = useRef(null)
      const atBottomRef = useRef(true)
      const previousCountRef = useRef(0)
      const pendingPrependRef = useRef(null)

      const activeJob = useMemo(
        () => (jobs || []).find((job) => (job.status === 'queued' || job.status === 'running') && job.sessionId === id),
        [jobs, id],
      )
      const activeJobKey = activeJob?.id ?? null
      const previousJobKeyRef = useRef(activeJobKey)

      const loadLatest = useCallback(async () => {
        try {
          const payload = await postOp({ op: 'session', id, limit: 80 })
          setDetail((previous) => {
            if (previous.id !== id) {
              return { id, session: payload.session, messages: payload.messages, hasMore: payload.hasMore, loading: false, error: null }
            }
            if (previous.messages.length === 0) {
              return { id, session: payload.session, messages: payload.messages, hasMore: payload.hasMore, loading: false, error: null }
            }
            const merged = new Map(previous.messages.map((message) => [message.id, message]))
            for (const message of payload.messages) merged.set(message.id, message)
            return {
              ...previous,
              session: payload.session,
              messages: [...merged.values()].sort((a, b) => a.id - b.id),
              hasMore: previous.hasMore,
              loading: false,
              error: null,
            }
          })
        } catch (caught) {
          setDetail((previous) => ({
            ...previous,
            loading: false,
            error: caught instanceof Error ? caught.message : String(caught),
          }))
        }
      }, [id])

      useEffect(() => {
        setDetail({ id, session: null, messages: [], hasMore: false, loading: true, error: null })
        setText('')
        setSendError(null)
        setActionError(null)
        setEditingTitle(false)
        atBottomRef.current = true
        previousCountRef.current = 0
        pendingPrependRef.current = null
        void loadLatest()
      }, [id, loadLatest])

      useEffect(() => {
        const interval = activeJobKey ? 2500 : 5000
        const timer = setInterval(() => {
          if (!document.hidden) void loadLatest()
        }, interval)
        return () => clearInterval(timer)
      }, [activeJobKey, loadLatest])

      useEffect(() => {
        const previous = previousJobKeyRef.current
        previousJobKeyRef.current = activeJobKey
        if (previous && !activeJobKey) void loadLatest()
      }, [activeJobKey, loadLatest])

      useEffect(() => {
        const element = scrollRef.current
        if (!element || detail.loading) return
        const marker = pendingPrependRef.current
        if (marker) {
          pendingPrependRef.current = null
          window.requestAnimationFrame(() => {
            const current = scrollRef.current
            if (current) current.scrollTop = marker.top + (current.scrollHeight - marker.height)
          })
          return
        }
        const count = detail.messages.length
        if (count !== previousCountRef.current) {
          previousCountRef.current = count
          if (atBottomRef.current) element.scrollTop = element.scrollHeight
        }
      }, [detail.loading, detail.messages.length])

      const loadEarlier = async () => {
        if (loadingEarlier || !detail.messages.length) return
        const element = scrollRef.current
        pendingPrependRef.current = element
          ? { height: element.scrollHeight, top: element.scrollTop }
          : { height: 0, top: 0 }
        setLoadingEarlier(true)
        setActionError(null)
        try {
          const oldest = detail.messages[0].id
          const payload = await postOp({ op: 'session', id, limit: 80, before: oldest })
          setDetail((previous) => {
            const merged = new Map(previous.messages.map((message) => [message.id, message]))
            for (const message of payload.messages) merged.set(message.id, message)
            return {
              ...previous,
              session: payload.session ?? previous.session,
              messages: [...merged.values()].sort((a, b) => a.id - b.id),
              hasMore: payload.hasMore,
              error: null,
            }
          })
        } catch (caught) {
          pendingPrependRef.current = null
          setActionError(caught instanceof Error ? caught.message : String(caught))
        } finally {
          setLoadingEarlier(false)
        }
      }

      const send = async () => {
        const message = text
        if (!message.trim() || sendBusy || activeJob) return
        setSendBusy(true)
        setSendError(null)
        try {
          await postOp({ op: 'send', id, message })
          setText('')
          atBottomRef.current = true
          await source.load()
          setTimeout(() => { void loadLatest() }, 600)
        } catch (caught) {
          setSendError(tt('composer.sendFailed', { message: caught instanceof Error ? caught.message : String(caught) }))
        } finally {
          setSendBusy(false)
        }
      }

      const cancelJob = async (jobId) => {
        setActionError(null)
        try {
          await postOp({ op: 'cancel', jobId })
          await source.load()
        } catch (caught) {
          setActionError(caught instanceof Error ? caught.message : String(caught))
        }
      }

      const runAction = async (name, operation) => {
        setBusyAction(name)
        setActionError(null)
        try {
          await operation()
        } catch (caught) {
          setActionError(caught instanceof Error ? caught.message : String(caught))
        } finally {
          setBusyAction(null)
        }
      }

      const rename = () => {
        const title = titleDraft.trim()
        if (!title) return
        void runAction('rename', async () => {
          await postOp({ op: 'rename', id, title })
          setEditingTitle(false)
          await loadLatest()
          await source.load()
        })
      }

      const togglePin = () => {
        const pinned = !detail.session?.pinned
        void runAction('pin', async () => {
          await postOp({ op: 'pin', id, pinned })
          await loadLatest()
          await source.load()
        })
      }

      const remove = () => {
        const title = detail.session ? sessionTitle(detail.session, tt) : id
        if (typeof window !== 'undefined' && typeof window.confirm === 'function'
          && !window.confirm(tt('session.deleteConfirm', { title }))) return
        void runAction('delete', async () => {
          await postOp({ op: 'delete', id })
          await source.load()
          onRefreshList?.()
          onDeleted?.()
        })
      }

      const session = detail.session
      const title = session ? sessionTitle(session, tt) : id
      const active = Boolean(activeJob)

      return h('div', { className: 'dh-detail' },
        h('div', { className: 'dh-detail-head' },
          h('div', { className: 'dh-detail-top' },
            h('button', { type: 'button', className: 'dh-btn dh-btn-ghost', onClick: onBack }, h(IconBack, { size: 14 }), tt('session.back')),
            h('div', { className: 'dh-detail-actions' },
              session
                ? h(React.Fragment, null,
                    h('button', {
                      type: 'button',
                      className: 'dh-btn dh-btn-small',
                      disabled: Boolean(busyAction),
                      onClick: () => onOpenChat?.(id),
                    }, h(IconMessage, { size: 13 }), tt('chat.openInChat')),
                    h('button', {
                      type: 'button',
                      className: 'dh-btn dh-btn-small',
                      disabled: Boolean(busyAction),
                      onClick: togglePin,
                    }, h(IconPin, { size: 13 }), session.pinned ? tt('session.unpin') : tt('session.pin')),
                    h('button', {
                      type: 'button',
                      className: 'dh-btn dh-btn-small',
                      disabled: Boolean(busyAction),
                      onClick: () => {
                        setTitleDraft(session.title || '')
                        setEditingTitle(true)
                      },
                    }, h(IconPencil, { size: 13 }), tt('session.rename')),
                    h('button', {
                      type: 'button',
                      className: 'dh-btn dh-btn-small dh-btn-danger',
                      disabled: Boolean(busyAction),
                      onClick: remove,
                    }, h(IconTrash, { size: 13 }), busyAction === 'delete' ? tt('session.deleting') : tt('session.delete')))
                : null)),
          h('div', { className: 'dh-detail-title-row' },
            editingTitle
              ? h('div', { className: 'dh-rename-row' },
                  h('input', {
                    className: 'dh-input',
                    value: titleDraft,
                    placeholder: tt('session.renamePrompt'),
                    onChange: (event) => setTitleDraft(event.target.value),
                    onKeyDown: (event) => {
                      if (event.key === 'Enter') rename()
                      if (event.key === 'Escape') setEditingTitle(false)
                    },
                    autoFocus: true,
                  }),
                  h('button', { type: 'button', className: 'dh-btn dh-btn-primary dh-btn-small', disabled: Boolean(busyAction) || !titleDraft.trim(), onClick: rename }, tt('session.renameSave')),
                  h('button', { type: 'button', className: 'dh-btn dh-btn-small', disabled: Boolean(busyAction), onClick: () => setEditingTitle(false) }, tt('session.renameCancel')))
              : h('h1', { className: 'dh-detail-title' }, title),
            session
              ? h('div', { className: 'dh-detail-badges' },
                  h(Pill, { tone: STATUS_TONE[session.status] || 'muted' }, tt(`session.status.${session.status}`)),
                  h(Pill, { tone: 'muted' }, session.source || tt('session.sourceUnknown')),
                  session.pinned ? h(Pill, { tone: 'brand' }, tt('session.pinned')) : null,
                  session.archived ? h(Pill, { tone: 'muted' }, tt('session.archived')) : null)
              : null),
          session
            ? h('div', { className: 'dh-meta' },
                session.startedAt ? h('span', null, tt('session.metaStarted', { time: formatTime(session.startedAt) })) : null,
                session.lastActivityAt ? h('span', null, tt('session.metaLastActivity', { time: formatTime(session.lastActivityAt) })) : null,
                session.model ? h('span', { title: session.model }, tt('session.metaModel'), ' ', h('b', null, session.model)) : null,
                session.cwd ? h('span', { title: session.cwd }, tt('session.metaCwd'), ' ', h('code', null, session.cwd)) : null,
                h('span', null, tt('session.metaMessages', { count: session.messageCount })),
                session.toolCallCount ? h('span', null, tt('session.metaTools', { count: session.toolCallCount })) : null,
                h('span', { title: fullNumber(session.tokens?.total) }, tt('session.metaTokens', { value: compactNumber(session.tokens?.total) })),
                session.costUsd ? h('span', null, tt('session.metaCost', { value: formatCost(session.costUsd) })) : null)
            : null,
          actionError ? h('div', { className: 'dh-inline-error', role: 'alert' }, actionError) : null),
        h('div', { className: 'dh-transcript', ref: scrollRef, onScroll: (event) => {
          const element = event.currentTarget
          atBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 48
        } },
          detail.loading && !session
            ? h('div', { className: 'dh-empty' }, tt('session.loading'))
            : null,
          !detail.loading && detail.error && !session
            ? h('div', { className: 'dh-empty' },
                h('span', { className: 'dh-empty-icon', 'aria-hidden': 'true' }, '⚠'),
                tt('panel.loadError', { message: detail.error }),
                h('button', { type: 'button', className: 'dh-btn', onClick: () => void loadLatest() }, tt('common.retry')))
            : null,
          !detail.loading && detail.error && session
            ? h('div', { className: 'dh-inline-error', role: 'status' }, tt('panel.loadError', { message: detail.error }))
            : null,
          detail.messages.length === 0 && !detail.loading && !detail.error
            ? h('div', { className: 'dh-empty' }, tt('session.empty'))
            : detail.messages.map((message) => h(MessageRow, { key: message.id, message, tt })),
          detail.hasMore
            ? h('button', {
                type: 'button',
                className: 'dh-btn dh-load-more',
                disabled: loadingEarlier,
                onClick: loadEarlier,
              }, loadingEarlier ? tt('session.loadingMore') : tt('session.loadMore'))
            : null),
        h('div', { className: 'dh-composer-wrap' },
          activeJob
            ? h('div', { className: 'dh-job-banner' },
                h('span', { className: 'dh-job-state' },
                  h('span', { className: 'dh-dot', 'data-tone': activeJob.status === 'running' ? 'brand' : 'warn' }),
                  activeJob.status === 'running' ? tt('job.statusRunning') : tt('job.statusQueued')),
                h('span', { className: 'dh-job-preview', title: activeJob.messagePreview }, activeJob.messagePreview),
                h('button', { type: 'button', className: 'dh-btn dh-btn-small', onClick: () => void cancelJob(activeJob.id) }, tt('job.cancel')))
            : null,
          sendError ? h('div', { className: 'dh-inline-error', role: 'alert' }, sendError) : null,
          h('div', { className: 'dh-composer' },
            h('textarea', {
              className: 'dh-textarea dh-composer-input',
              rows: 2,
              value: text,
              placeholder: active ? tt('job.statusRunning') : tt('composer.placeholder'),
              disabled: sendBusy || active,
              onChange: (event) => setText(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !event.nativeEvent?.isComposing) {
                  event.preventDefault()
                  void send()
                }
              },
            }),
            h('button', {
              type: 'button',
              className: 'dh-btn dh-btn-primary',
              disabled: sendBusy || active || !text.trim(),
              onClick: () => void send(),
            }, sendBusy ? tt('composer.sending') : tt('composer.send'))),
          h('div', { className: 'dh-muted dh-small dh-composer-hint' }, tt('composer.hint'))))
    }

    const CSS = `
.dh-root{position:relative;container-type:inline-size;min-width:0;width:100%;height:100%;overflow:hidden;box-sizing:border-box;background:var(--dsw-alias-bg-base,#fafafa);color:var(--dsw-alias-label-primary,#1a1a1a);font-size:14px;line-height:1.5;font-family:var(--dsw-font-family,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif);-webkit-font-smoothing:antialiased}
.dh-root *{box-sizing:border-box}
.dh-page{max-width:1240px;height:100%;min-height:0;margin:0 auto;padding:24px 32px 20px;display:flex;flex-direction:column;gap:16px}
.dh-header{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.dh-brand{display:flex;align-items:center;gap:12px;min-width:0}
.dh-logo{width:42px;height:42px;border-radius:12px;display:flex;align-items:center;justify-content:center;flex:none;background:var(--dsw-alias-bg-layer-2,#f0f1f3);border:1px solid var(--dsw-alias-border-l1,#e6e6e6);color:var(--dsw-alias-brand-primary,#4d6bfe)}
.dh-title-wrap{display:flex;flex-direction:column;gap:2px;min-width:0}
.dh-title{font-size:21px;font-weight:650;letter-spacing:-.01em;line-height:1.3;margin:0}
.dh-sub{font-size:12.5px;color:var(--dsw-alias-label-secondary,#6b6b6b);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:60vw}
.dh-head-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dh-tabs{display:inline-flex;gap:2px;padding:4px;border-radius:10px;background:var(--dsw-alias-bg-layer-2,#f0f1f3)}
.dh-tab{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#6b6b6b);font:inherit;font-size:12.5px;font-weight:500;padding:5px 11px;border-radius:7px;cursor:pointer;white-space:nowrap}
.dh-tab:hover{color:var(--dsw-alias-label-primary,#1a1a1a)}
.dh-tab[data-active="true"]{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1a1a1a);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.08)}
.dh-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;padding:0 12px;border:1px solid var(--dsw-alias-border-l1,#e2e2e2);border-radius:9px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-secondary,#555);font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;white-space:nowrap;transition:background .15s ease,border-color .15s ease,color .15s ease}
.dh-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2,#f5f5f5);color:var(--dsw-alias-label-primary,#1a1a1a);border-color:var(--dsw-alias-border-l2,#d0d0d0)}
.dh-btn:disabled{opacity:.5;cursor:default}
.dh-btn-small{height:30px;padding:0 9px;font-size:12px}
.dh-btn-primary{border-color:var(--dsw-alias-brand-primary,#4d6bfe);background:var(--dsw-alias-brand-primary,#4d6bfe);color:#fff}
.dh-btn-primary:hover:not(:disabled){background:var(--dsw-alias-brand-primary,#4d6bfe);color:#fff;filter:brightness(.94)}
.dh-btn-ghost{border-color:transparent;background:transparent}
.dh-btn-danger{color:var(--dsw-alias-state-error-primary,#e5484d);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 35%,var(--dsw-alias-border-l1,#e2e2e2))}
.dh-icon-btn{width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#666);cursor:pointer}
.dh-icon-btn:hover{background:var(--dsw-alias-bg-layer-2,#f0f1f3);color:var(--dsw-alias-label-primary,#1a1a1a)}
.dh-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;align-items:stretch}
.dh-card{background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:14px;padding:14px 16px 13px;display:flex;flex-direction:column;gap:8px;min-width:0}
.dh-card-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:var(--dsw-alias-label-secondary,#6b6b6b);font-weight:500}
.dh-card-title{white-space:nowrap}
.dh-card-icon{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:7px;background:var(--dsw-alias-bg-layer-2,#f2f3f5);color:var(--dsw-alias-label-secondary,#6b6b6b)}
.dh-stat-value{font-size:25px;font-weight:680;letter-spacing:-.02em;line-height:1.15;font-variant-numeric:tabular-nums}
.dh-stat-value small{font-size:12px;font-weight:500;color:var(--dsw-alias-label-tertiary,#999);margin-left:4px;letter-spacing:0}
.dh-stat-foot{display:flex;gap:9px;flex-wrap:wrap;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);font-variant-numeric:tabular-nums}
.dh-stat-foot b{color:var(--dsw-alias-label-secondary,#6b6b6b);font-weight:600}
.dh-state-line{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;white-space:nowrap}
.dh-dot{width:7px;height:7px;border-radius:50%;flex:none;background:var(--dsw-alias-label-tertiary,#999)}
.dh-dot[data-tone="success"],.dh-state-line[data-tone="success"]{color:var(--dsw-alias-state-success-primary,#2fb344)}
.dh-dot[data-tone="success"]{background:var(--dsw-alias-state-success-primary,#2fb344)}
.dh-dot[data-tone="warn"],.dh-state-line[data-tone="warn"]{color:var(--dsw-alias-state-warn-primary,#d97706)}
.dh-dot[data-tone="warn"]{background:var(--dsw-alias-state-warn-primary,#d97706)}
.dh-dot[data-tone="error"],.dh-state-line[data-tone="error"]{color:var(--dsw-alias-state-error-primary,#e5484d)}
.dh-dot[data-tone="error"]{background:var(--dsw-alias-state-error-primary,#e5484d)}
.dh-dot[data-tone="brand"],.dh-state-line[data-tone="brand"]{color:var(--dsw-alias-brand-primary,#4d6bfe)}
.dh-dot[data-tone="brand"]{background:var(--dsw-alias-brand-primary,#4d6bfe)}
.dh-dot[data-tone="muted"],.dh-state-line[data-tone="muted"]{color:var(--dsw-alias-label-tertiary,#999)}
.dh-pill{display:inline-flex;align-items:center;gap:4px;padding:1px 8px;border-radius:99px;border:1px solid var(--dsw-alias-border-l1,#e6e6e6);background:var(--dsw-alias-bg-layer-2,#f4f5f6);color:var(--dsw-alias-label-secondary,#6b6b6b);font-size:10.5px;line-height:1.7;white-space:nowrap}
.dh-pill[data-tone="success"]{color:var(--dsw-alias-state-success-primary,#2fb344);border-color:rgba(47,179,68,.35);background:rgba(47,179,68,.07)}
.dh-pill[data-tone="warn"]{color:var(--dsw-alias-state-warn-primary,#d97706);border-color:rgba(217,119,6,.35);background:rgba(217,119,6,.07)}
.dh-pill[data-tone="error"]{color:var(--dsw-alias-state-error-primary,#e5484d);border-color:rgba(229,72,77,.35);background:rgba(229,72,77,.07)}
.dh-pill[data-tone="brand"]{color:var(--dsw-alias-brand-primary,#4d6bfe);border-color:rgba(77,107,254,.35);background:rgba(77,107,254,.07)}
.dh-platforms{display:flex;flex-wrap:wrap;gap:6px;min-height:24px}
.dh-gateway-meta{display:flex;flex-wrap:wrap;gap:8px 12px;font-size:11.5px;color:var(--dsw-alias-label-secondary,#6b6b6b);font-variant-numeric:tabular-nums}
.dh-gateway-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:auto}
.dh-muted{color:var(--dsw-alias-label-tertiary,#8a8a8a)}
.dh-small{font-size:11.5px}
.dh-models-card{gap:7px}
.dh-model-row{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-width:0}
.dh-model-name{font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:11px;color:var(--dsw-alias-label-secondary,#666);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.dh-model-val{font-size:11px;color:var(--dsw-alias-label-primary,#1a1a1a);font-variant-numeric:tabular-nums;font-weight:600;flex:none}
.dh-model-foot{display:flex;gap:10px;flex-wrap:wrap;font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);margin-top:auto}
.dh-model-foot b{color:var(--dsw-alias-label-secondary,#6b6b6b)}
.dh-list-page{display:flex;flex-direction:column;gap:12px;min-height:0;flex:1}
.dh-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.dh-searchwrap{position:relative;flex:1;min-width:220px;max-width:420px}
.dh-search-icon{position:absolute;left:11px;top:50%;transform:translateY(-50%);display:flex;color:var(--dsw-alias-label-tertiary,#999);pointer-events:none}
.dh-search{width:100%;height:34px;border:1px solid var(--dsw-alias-border-l1,#e2e2e2);border-radius:9px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1a1a1a);font:inherit;font-size:12.5px;padding:0 10px 0 33px;outline:0}
.dh-search:focus,.dh-input:focus,.dh-textarea:focus,.dh-select:focus{border-color:var(--dsw-alias-brand-primary,#4d6bfe);box-shadow:0 0 0 2px rgba(77,107,254,.12)}
.dh-select{height:34px;border:1px solid var(--dsw-alias-border-l1,#e2e2e2);border-radius:9px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-secondary,#555);font:inherit;font-size:12.5px;padding:0 8px;outline:0;max-width:170px}
.dh-check{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--dsw-alias-label-secondary,#666);white-space:nowrap;cursor:pointer}
.dh-check input{accent-color:var(--dsw-alias-brand-primary,#4d6bfe)}
.dh-toolbar-count{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);margin-left:auto;white-space:nowrap}
.dh-scroll{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:8px;padding:2px 2px 10px}
.dh-session{width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:6px;transition:border-color .15s ease,background .15s ease}
.dh-session:hover{border-color:var(--dsw-alias-brand-primary,#4d6bfe);background:var(--dsw-alias-bg-layer-1,#fff)}
.dh-session-top{display:flex;align-items:center;gap:8px;min-width:0}
.dh-status-dot{width:8px;height:8px;border-radius:50%;flex:none;background:var(--dsw-alias-label-tertiary,#aaa)}
.dh-session[data-status="running"] .dh-status-dot{background:var(--dsw-alias-brand-primary,#4d6bfe);box-shadow:0 0 0 3px rgba(77,107,254,.14)}
.dh-session[data-status="open"] .dh-status-dot{background:var(--dsw-alias-state-warn-primary,#d97706)}
.dh-session[data-status="ended"] .dh-status-dot{background:var(--dsw-alias-label-tertiary,#b0b0b0)}
.dh-session-title{font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary,#1a1a1a);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1}
.dh-session-badges{display:inline-flex;align-items:center;gap:5px;flex:none}
.dh-session-preview{font-size:12.5px;color:var(--dsw-alias-label-secondary,#666);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dh-session-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);font-variant-numeric:tabular-nums}
.dh-session-meta span{display:inline-flex;align-items:center;gap:4px;min-width:0}
.dh-session-meta b{color:var(--dsw-alias-label-secondary,#6b6b6b);font-weight:600}
.dh-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:48px 16px;color:var(--dsw-alias-label-tertiary,#8a8a8a);font-size:13px}
.dh-empty-icon{font-size:22px}
.dh-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);padding-top:2px}
.dh-footer-error{color:var(--dsw-alias-state-error-primary,#e5484d)}
.dh-inline-error{font-size:12px;color:var(--dsw-alias-state-error-primary,#e5484d);background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 8%,transparent);border-radius:8px;padding:7px 9px;overflow-wrap:anywhere}
.dh-jobs{display:flex;flex-direction:column;gap:6px}
.dh-job{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-left:3px solid var(--dsw-alias-brand-primary,#4d6bfe);border-radius:10px;padding:7px 10px;font-size:12px}
.dh-job[data-status="queued"]{border-left-color:var(--dsw-alias-state-warn-primary,#d97706)}
.dh-job-state{display:inline-flex;align-items:center;gap:5px;font-weight:600;white-space:nowrap}
.dh-job-kind{color:var(--dsw-alias-label-secondary,#666);white-space:nowrap}
.dh-job-preview{flex:1;min-width:120px;color:var(--dsw-alias-label-secondary,#666);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dh-modal-backdrop{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.36);display:flex;align-items:center;justify-content:center;padding:24px}
.dh-modal{width:min(580px,100%);max-height:90vh;overflow:auto;background:var(--dsw-alias-bg-base,#fafafa);border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:11px;box-shadow:0 16px 48px rgba(0,0,0,.22)}
.dh-modal-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
.dh-modal-head h3{margin:0;font-size:16px;font-weight:650}
.dh-modal-actions{display:flex;justify-content:flex-end;gap:8px}
.dh-textarea{width:100%;resize:vertical;min-height:74px;border:1px solid var(--dsw-alias-border-l1,#e2e2e2);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1a1a1a);font:inherit;font-size:13px;line-height:1.55;padding:9px 11px;outline:0}
.dh-input{width:100%;height:34px;border:1px solid var(--dsw-alias-border-l1,#e2e2e2);border-radius:9px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1a1a1a);font:inherit;font-size:12.5px;padding:0 10px;outline:0;min-width:0}
.dh-field{display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--dsw-alias-label-secondary,#666)}
.dh-detail{display:flex;flex-direction:column;gap:12px;min-height:0;flex:1}
.dh-chat{display:flex;flex-direction:column;gap:12px;min-height:0;flex:1}
.dh-chat-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:14px;padding:12px 16px}
.dh-chat-title-wrap{display:flex;flex-direction:column;gap:2px;min-width:0}
.dh-chat-title{font-size:17px;font-weight:650;line-height:1.35;overflow-wrap:anywhere}
.dh-chat-sub{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);overflow-wrap:anywhere}
.dh-chat-cwd{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dh-chat-cwd .dh-input{max-width:380px;flex:1;min-width:180px}
.dh-detail-head{display:flex;flex-direction:column;gap:9px;background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:14px;padding:13px 16px}
.dh-detail-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.dh-detail-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.dh-detail-title-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.dh-detail-title{margin:0;font-size:19px;font-weight:650;line-height:1.35;letter-spacing:-.01em;overflow-wrap:anywhere;min-width:0}
.dh-detail-badges{display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap}
.dh-rename-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:220px;flex:1}
.dh-meta{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);font-variant-numeric:tabular-nums}
.dh-meta span{display:inline-flex;align-items:center;gap:4px;min-width:0;overflow-wrap:anywhere}
.dh-meta b{color:var(--dsw-alias-label-secondary,#6b6b6b);font-weight:600}
.dh-meta code{font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:10.5px;color:var(--dsw-alias-label-secondary,#6b6b6b);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:280px}
.dh-transcript{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:2px 2px 8px}
.dh-load-more{align-self:center}
.dh-msg{border-radius:12px;padding:10px 13px;display:flex;flex-direction:column;gap:5px;min-width:0}
.dh-msg-user{align-self:stretch;background:var(--dsw-alias-bg-layer-2,#f3f4f6);border-left:3px solid var(--dsw-alias-brand-primary,#4d6bfe)}
.dh-msg-assistant{background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,#e6e6e6)}
.dh-msg-pending{opacity:.92}
.dh-msg-streaming{border-style:dashed}
.dh-stream-cancel{margin-left:auto;height:24px;padding:0 7px;font-size:11px}
.dh-stream-cursor{display:inline-block;width:2px;height:1em;margin-left:2px;vertical-align:-2px;background:var(--dsw-alias-brand-primary,#4d6bfe);animation:dh-blink 1s steps(2) infinite}
.dh-typing{display:inline-flex;align-items:center;gap:4px;padding:2px 0}
.dh-typing span{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-tertiary,#999);animation:dh-bounce 1.2s ease-in-out infinite}
.dh-typing span:nth-child(2){animation-delay:.18s}
.dh-typing span:nth-child(3){animation-delay:.36s}
@keyframes dh-blink{0%,49%{opacity:1}50%,100%{opacity:0}}
@keyframes dh-bounce{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}
.dh-msg[data-kind="internal_notification"]{border-style:dashed}
.dh-msg-head{display:flex;align-items:center;gap:7px;font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a)}
.dh-role{font-weight:650;color:var(--dsw-alias-label-secondary,#6b6b6b)}
.dh-kind{font-size:10px;border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:99px;padding:0 6px;color:var(--dsw-alias-label-tertiary,#8a8a8a)}
.dh-text{font-size:13.5px;line-height:1.65;white-space:pre-wrap;overflow-wrap:anywhere}
.dh-toolcalls{font-size:11.5px;color:var(--dsw-alias-brand-primary,#4d6bfe);background:rgba(77,107,254,.07);border-radius:8px;padding:4px 8px;align-self:flex-start;overflow-wrap:anywhere}
.dh-reasoning{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);margin-top:2px}
.dh-reasoning summary{cursor:pointer;user-select:none}
.dh-reasoning pre{margin:6px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;max-height:260px;overflow:auto;font-family:inherit;font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary,#666)}
.dh-tool{border:1px dashed var(--dsw-alias-border-l1,#dcdcdc);background:var(--dsw-alias-bg-layer-2,#f7f7f8);font-size:12px}
.dh-tool-summary{display:flex;align-items:center;gap:7px;cursor:pointer;color:var(--dsw-alias-label-secondary,#666);min-width:0}
.dh-tool-name{font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:11px;color:var(--dsw-alias-label-primary,#1a1a1a)}
.dh-tool-text{margin:6px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;max-height:340px;overflow:auto;font-family:inherit;font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary,#666)}
.dh-composer-wrap{display:flex;flex-direction:column;gap:7px}
.dh-job-banner{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:10px;padding:7px 10px;font-size:12px}
.dh-composer{display:flex;align-items:flex-end;gap:8px}
.dh-composer-input{flex:1;min-height:44px;max-height:180px;resize:vertical}
.dh-composer .dh-btn{height:44px;padding:0 18px}
.dh-composer-hint{text-align:right}
@container (max-width:1040px){.dh-overview{grid-template-columns:repeat(2,minmax(0,1fr))}}
@container (max-width:700px){.dh-page{padding:16px 14px 14px}.dh-overview{grid-template-columns:1fr}.dh-sub{max-width:70vw}.dh-toolbar-count{margin-left:0}}
@media (prefers-reduced-motion: reduce){.dh-stream-cursor,.dh-typing span{animation:none}}
`

    const STYLE_ID = 'dsh-hermes-plugin-styles'

    function installStyles() {
      let stopped = false
      const applyTo = (doc) => {
        if (!doc || !doc.head || !doc.getElementById) return
        if (doc.getElementById(STYLE_ID)) return
        const style = doc.createElement('style')
        style.id = STYLE_ID
        style.textContent = CSS
        doc.head.appendChild(style)
      }
      applyTo(document)
      const timer = setInterval(() => { if (!stopped) applyTo(document) }, 3000)
      return () => {
        stopped = true
        clearInterval(timer)
        const existing = document.getElementById(STYLE_ID)
        if (existing && existing.parentNode) existing.parentNode.removeChild(existing)
      }
    }

    function Panel({ t, source }) {
      const tt = useMemo(() => makeT(t), [t])
      const state = useSyncExternalStore(source.subscribe, source.getSnapshot)
      const { data, status, error } = state
      const [search, setSearch] = useState('')
      const [sourceFilter, setSourceFilter] = useState('all')
      const [statusFilter, setStatusFilter] = useState('all')
      const [hideArchived, setHideArchived] = useState(true)
      const [openId, setOpenId] = useState(null)
      const [mode, setMode] = useState('chat')
      const [chatSessionId, setChatSessionId] = useState(() => lastChatSessionId)
      const [chatJobId, setChatJobId] = useState(null)
      const [chatPendingText, setChatPendingText] = useState(null)
      const [chatCwd, setChatCwd] = useState('')
      const [jobNotice, setJobNotice] = useState(null)
      const [gatewayBusy, setGatewayBusy] = useState(false)
      const [gatewayError, setGatewayError] = useState(null)
      const [cancellingIds, setCancellingIds] = useState({})
      const rootRef = useRef(null)

      const hasActiveJobs = (data.jobs || []).some((job) => job.status === 'queued' || job.status === 'running')
      const gatewayTransitional = ['starting', 'stopping'].includes(data.gateway?.state)
      const pollInterval = hasActiveJobs || gatewayTransitional ? 1000 : 8000
      const chatActiveJob = (data.jobs || []).find((job) => (
        (job.status === 'queued' || job.status === 'running')
        && ((chatJobId && job.id === chatJobId) || (chatSessionId && job.sessionId === chatSessionId))
      ))

      useEffect(() => {
        void source.load()
      }, [source])

      useEffect(() => {
        lastChatSessionId = chatSessionId
      }, [chatSessionId])

      useEffect(() => {
        const tick = () => {
          if (!document.hidden) void source.load()
        }
        const timer = setInterval(tick, pollInterval)
        const onVisible = () => { if (!document.hidden) tick() }
        document.addEventListener('visibilitychange', onVisible)
        return () => {
          clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
        }
      }, [pollInterval, source])

      useEffect(() => {
        if (!chatJobId) return
        const job = (data.jobs || []).find((entry) => entry.id === chatJobId)
        if (!job) return
        if (job.status === 'succeeded') {
          setChatJobId(null)
          setChatCwd('')
          if (job.resultSessionId) {
            setChatSessionId(job.resultSessionId)
            setJobNotice(null)
          } else {
            setChatPendingText(null)
            setJobNotice(tt('job.unknownSession'))
          }
        } else if (job.status === 'failed') {
          setChatJobId(null)
          setChatPendingText(null)
          setJobNotice(tt('job.failedDetail', { message: job.error || 'unknown' }))
        } else if (job.status === 'cancelled') {
          setChatJobId(null)
          setChatPendingText(null)
          setJobNotice(tt('job.cancelledDetail'))
        }
      }, [data.jobs, chatJobId, tt])

      const gatewayControl = async (action) => {
        if (action === 'stop' && typeof window !== 'undefined' && typeof window.confirm === 'function'
          && !window.confirm(tt('gateway.confirmStop'))) return
        if (action === 'restart' && typeof window !== 'undefined' && typeof window.confirm === 'function'
          && !window.confirm(tt('gateway.confirmRestart'))) return
        setGatewayBusy(true)
        setGatewayError(null)
        try {
          await postOp({ op: 'gateway', gatewayAction: action })
          await source.load()
        } catch (caught) {
          setGatewayError(caught instanceof Error ? caught.message : String(caught))
        } finally {
          setGatewayBusy(false)
        }
      }

      const cancelJob = async (jobId) => {
        setCancellingIds((previous) => ({ ...previous, [jobId]: true }))
        try {
          await postOp({ op: 'cancel', jobId })
          await source.load()
        } catch (caught) {
          setJobNotice(tt('job.failedDetail', { message: caught instanceof Error ? caught.message : String(caught) }))
        } finally {
          setCancellingIds((previous) => {
            const next = { ...previous }
            delete next[jobId]
            return next
          })
        }
      }

      const startNewChat = () => {
        if (chatActiveJob) return
        setMode('chat')
        setOpenId(null)
        setChatSessionId(null)
        setChatJobId(null)
        setChatPendingText(null)
        setChatCwd('')
        setJobNotice(null)
      }

      const openSessionInChat = (sessionId) => {
        setMode('chat')
        setOpenId(null)
        setChatSessionId(sessionId)
        setChatJobId(null)
        setChatPendingText(null)
        setChatCwd('')
        setJobNotice(null)
      }

      const sessions = useMemo(() => data.sessions || [], [data.sessions])
      const sourceOptions = useMemo(() => {
        const set = new Set()
        for (const session of sessions) if (session.source) set.add(session.source)
        return [...set].sort()
      }, [sessions])
      const filtered = useMemo(() => {
        const needle = search.trim().toLowerCase()
        return sessions.filter((session) => {
          if (hideArchived && session.archived) return false
          if (sourceFilter !== 'all' && session.source !== sourceFilter) return false
          if (statusFilter !== 'all' && session.status !== statusFilter) return false
          if (!needle) return true
          const haystack = [
            session.id,
            session.title || '',
            session.displayName || '',
            session.source,
            session.model || '',
            session.cwd || '',
            session.preview || '',
            session.lastUserPreview || '',
          ].join('\n').toLowerCase()
          return haystack.includes(needle)
        })
      }, [sessions, search, sourceFilter, statusFilter, hideArchived])

      const refresh = () => { void source.load() }

      const header = h('div', { className: 'dh-header' },
        h('div', { className: 'dh-brand' },
          h('div', { className: 'dh-logo' }, h(IconHermes, { size: 26 })),
          h('div', { className: 'dh-title-wrap' },
            h('h1', { className: 'dh-title' }, tt('panel.title')),
            h('span', { className: 'dh-sub' }, `${tt('panel.subtitle')}${data.home ? ` · ${data.home}` : ''}`))),
        h('div', { className: 'dh-head-actions' },
          data.generatedAt
            ? h('span', { className: 'dh-muted dh-small' }, tt('panel.updatedAt', { time: formatTime(data.generatedAt) }))
            : null,
          h('div', { className: 'dh-tabs', role: 'tablist' },
            h('button', {
              type: 'button',
              className: 'dh-tab',
              role: 'tab',
              'aria-selected': mode === 'chat',
              'data-active': mode === 'chat',
              onClick: () => { setOpenId(null); setMode('chat') },
            }, tt('chat.tab')),
            h('button', {
              type: 'button',
              className: 'dh-tab',
              role: 'tab',
              'aria-selected': mode === 'sessions',
              'data-active': mode === 'sessions',
              onClick: () => { setOpenId(null); setMode('sessions'); setJobNotice(null) },
            }, tt('chat.sessionsTab'))),
          h('button', { type: 'button', className: 'dh-btn', onClick: refresh }, h(IconRefresh, { size: 13 }), tt('panel.refresh')),
          h('button', {
            type: 'button',
            className: 'dh-btn dh-btn-primary',
            disabled: Boolean(chatActiveJob),
            onClick: startNewChat,
          }, h(IconPlus, { size: 13 }), tt('panel.newChat'))))

      const footer = h('div', { className: 'dh-footer' },
        h('span', null, tt('filter.count', { shown: filtered.length, total: data.listInfo?.total ?? filtered.length })),
        (error || data.error) ? h('span', { className: 'dh-footer-error', role: 'status' }, tt('panel.error', { message: error || data.error })) : null)
      const databaseError = status === 'ready' && !data.overview && data.error

      const listView = h('div', { className: 'dh-list-page' },
        h(Overview, { data, gatewayBusy, gatewayError, onGateway: gatewayControl, tt }),
        h(JobsBanner, { jobs: data.jobs, onCancel: cancelJob, tt, cancellingIds }),
        jobNotice ? h('div', { className: 'dh-inline-error', role: 'status' }, jobNotice) : null,
        h('div', { className: 'dh-toolbar' },
          h('div', { className: 'dh-searchwrap' },
            h('span', { className: 'dh-search-icon' }, h(IconSearch, { size: 14 })),
            h('input', {
              className: 'dh-search',
              value: search,
              placeholder: tt('filter.searchPlaceholder'),
              onChange: (event) => setSearch(event.target.value),
              'aria-label': tt('filter.searchPlaceholder'),
            })),
          h('select', {
            className: 'dh-select',
            value: sourceFilter,
            onChange: (event) => setSourceFilter(event.target.value),
            'aria-label': tt('filter.sourceAll'),
          },
          h('option', { value: 'all' }, tt('filter.sourceAll')),
          sourceOptions.map((value) => h('option', { key: value, value }, value))),
          h('select', {
            className: 'dh-select',
            value: statusFilter,
            onChange: (event) => setStatusFilter(event.target.value),
            'aria-label': tt('filter.statusAll'),
          },
          h('option', { value: 'all' }, tt('filter.statusAll')),
          h('option', { value: 'running' }, tt('filter.running')),
          h('option', { value: 'open' }, tt('filter.open')),
          h('option', { value: 'ended' }, tt('filter.ended'))),
          h('label', { className: 'dh-check' },
            h('input', {
              type: 'checkbox',
              checked: hideArchived,
              onChange: (event) => setHideArchived(event.target.checked),
            }),
            tt('filter.hideArchived')),
          h('span', { className: 'dh-toolbar-count' }, tt('filter.count', {
            shown: filtered.length,
            total: data.listInfo?.total ?? filtered.length,
          }))),
        h('div', { className: 'dh-scroll' },
          status === 'loading' && sessions.length === 0
            ? h('div', { className: 'dh-empty', role: 'status' }, tt('panel.loading'))
            : null,
          status === 'error' && sessions.length === 0
            ? h('div', { className: 'dh-empty' },
                h('span', { className: 'dh-empty-icon', 'aria-hidden': 'true' }, '⚠'),
                tt('panel.loadError', { message: error || 'unknown' }),
                h('button', { type: 'button', className: 'dh-btn', onClick: refresh }, tt('panel.retry')))
            : null,
          databaseError
            ? h('div', { className: 'dh-empty' },
                h('span', { className: 'dh-empty-icon', 'aria-hidden': 'true' }, '⚠'),
                tt('panel.loadError', { message: data.error }),
                h('button', { type: 'button', className: 'dh-btn', onClick: refresh }, tt('panel.retry')))
            : null,
          status === 'ready' && !databaseError && filtered.length === 0
            ? h('div', { className: 'dh-empty' },
                h('span', { className: 'dh-empty-icon', 'aria-hidden': 'true' }, '◇'),
                h('span', null, tt('filter.empty')),
                h('span', { className: 'dh-small' }, tt('filter.emptyHint')))
            : null,
          filtered.map((session) => h('button', {
            type: 'button',
            className: 'dh-session',
            key: session.id,
            'data-status': session.status,
            onClick: () => { setJobNotice(null); setOpenId(session.id) },
          },
          h('div', { className: 'dh-session-top' },
            h('span', { className: 'dh-status-dot', 'aria-hidden': 'true' }),
            h('span', { className: 'dh-session-title', title: sessionTitle(session, tt) }, sessionTitle(session, tt)),
            h('span', { className: 'dh-session-badges' },
              session.pinned ? h(Pill, { tone: 'brand' }, tt('session.pinned')) : null,
              session.archived ? h(Pill, { tone: 'muted' }, tt('session.archived')) : null,
              h(Pill, { tone: STATUS_TONE[session.status] || 'muted' }, tt(`session.status.${session.status}`)))),
          h('div', { className: 'dh-session-preview' }, session.preview || tt('session.previewEmpty')),
          h('div', { className: 'dh-session-meta' },
            h('span', { title: session.source }, session.source || tt('session.sourceUnknown')),
            session.model ? h('span', { title: session.model }, h(IconModels, { size: 13 }), session.model) : null,
            h('span', null, h(IconMessage, { size: 13 }), String(session.messageCount)),
            h('span', { title: fullNumber(session.tokens?.total) }, h('b', null, compactNumber(session.tokens?.total ?? session.tokens?.input ?? 0)), ' tokens'),
            session.lastActivityAt ? h('span', null, h(IconClock, { size: 13 }), formatTime(session.lastActivityAt)) : null,
            session.cwd ? h('span', { title: session.cwd }, session.cwd) : null)))),
        footer)

      const chatView = h(ChatView, {
        sessionId: chatSessionId,
        jobId: chatJobId,
        setJobId: setChatJobId,
        pendingText: chatPendingText,
        setPendingText: setChatPendingText,
        cwd: chatCwd,
        setCwd: setChatCwd,
        jobs: data.jobs,
        source,
        notice: jobNotice,
        clearNotice: () => setJobNotice(null),
        tt,
        onOpenSession: (sessionId) => {
          setMode('sessions')
          setOpenId(sessionId)
          setJobNotice(null)
        },
      })

      return h('div', { className: 'dh-root', ref: rootRef },
        h('div', { className: 'dh-page' },
          openId
            ? h(SessionView, {
                key: openId,
                id: openId,
                source,
                jobs: data.jobs,
                tt,
                onBack: () => { setOpenId(null); setJobNotice(null) },
                onDeleted: () => { setOpenId(null); setJobNotice(null) },
                onRefreshList: () => { void source.load() },
                onOpenChat: openSessionInChat,
              })
            : h(React.Fragment, null, header, mode === 'chat' ? chatView : listView)))
    }

    return {
      name: 'dsh-hermes-plugin',
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'dsh-hermes-plugin: dictionaries')
        const t = ctx.locale.bind(NS)
        ctx.effect(() => installStyles(), 'dsh-hermes-plugin: styles')
        const source = createHermesSource()

        ctx.effect(
          () => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 24,
            label: () => t('panel.title'),
            locale: NS,
          }, ({ size }) => h(IconHermes, { size: typeof size === 'number' ? size : 16 }))),
          'dsh-hermes-plugin: sidebar entry',
        )

        ctx.effect(
          () => ctx.slots.inject('main', () => ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
          }, (props) => h(Panel, { ...props, t, source }))),
          'dsh-hermes-plugin: main panel',
        )
      },
    }
  },
})
