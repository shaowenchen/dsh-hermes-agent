/**
 * dsh-hermes-agent — browser half.
 *
 * A sidebar entry ("Hermes") opening a panel that lists Hermes sessions from
 * `state.db`, reads a conversation's messages, controls the gateway service,
 * and starts new or continued conversations through the Host.
 */
window.__ModuleLoader__.load({
  id: 'dsh-hermes-agent',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } = React

    const NS = 'dshHermes'
    const PANEL_ID = 'hermes'
    const API = 'api/dsh.hermes'
    const CHAT_STORAGE_KEY = 'dsh-hermes.chat-session'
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
      'session.archive': '归档',
      'session.unarchive': '取消归档',
      'session.deleteConfirm': '删除对话“{title}”及其全部消息？此操作无法撤销。',
      'session.deleteManyConfirm': '删除选中的 {count} 个对话及其全部消息？此操作无法撤销。',
      'session.deleteManyPartial': '已删除 {deleted} 个对话，{failed} 个失败。',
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
      'message.copy': '复制',
      'message.copied': '已复制',
      'message.copyFailed': '复制失败',
      'message.toolsRunning': '正在调用工具',
      'composer.placeholder': '给 Hermes 发消息…（Enter 发送，Shift+Enter 换行）',
      'composer.send': '发送',
      'composer.sending': '发送中…',
      'composer.hint': 'Enter 发送 · Shift+Enter 换行 · 通过 Hermes CLI 运行，需人工批准的工具可能无法执行',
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
      'job.queueAborted': '任务未创建会话，排队消息未发送',
      'chat.tab': '对话',
      'chat.sessionsTab': '会话',
      'chat.statsTab': '统计',
      'chat.contextMenu': '对话操作',
      'chat.select': '批量选择',
      'chat.selectDone': '退出多选',
      'chat.selectAll': '全选',
      'chat.selectNone': '取消全选',
      'chat.selectAllShort': '全选',
      'chat.selectNoneShort': '清空',
      'chat.selectedCount': '已选 {count} 项',
      'chat.deleteSelected': '删除选中',
      'chat.deleteSelectedShort': '删除',
      'stats.sources': '会话来源',
      'stats.models': '模型用量',
      'stats.noSources': '暂无来源数据',
      'stats.noModels': '暂无模型数据',
      'stats.running': '{count} 个进行中',
      'chat.new': '新对话',
      'chat.newHint': '直接输入消息，与 Hermes 对话。第一条消息会创建新的 Hermes 会话。',
      'chat.empty': '直接和 Hermes 对话',
      'chat.emptyHint': '发送第一条消息后，会自动创建并打开新的 Hermes 会话。',
      'chat.cronReadOnly': '定时任务会话仅可查看；请新建对话继续与 Hermes 聊天。',
      'chat.cronReadOnlyPlaceholder': '定时任务会话仅可查看',
      'chat.streaming': 'Hermes 正在回复…',
      'chat.streamingQueue': 'Hermes 正在回复…（Enter 可排队发送下一条）',
      'chat.toolRunning': '正在调用 {name}…',
      'chat.queued': '排队中…',
      'chat.queueSend': '排队发送',
      'chat.stop': '停止',
      'chat.busyElsewhere': '另一个对话正在回复…',
      'chat.openSession': '在会话中打开',
      'chat.openInChat': '在对话中打开',
      'chat.cwd': '工作目录（可选）',
      'chat.cwdPlaceholder': '留空使用主目录',
      'chat.loadError': '加载对话失败：{message}',
      'chat.loading': '正在读取会话…',
      'chat.scrollBottom': '回到最新',
      'chat.openRail': '历史对话',
      'chat.railSearch': '搜索历史对话…',
      'chat.allSessions': '全部 {count} 个对话',
      'chat.noSessions': '还没有历史对话',
      'chat.suggest1': '看看当前目录里有什么文件',
      'chat.suggest2': '解释一下这个项目的结构',
      'chat.suggest3': '帮我为最近的改动写一个单元测试',
      'chat.suggest1Short': '看目录',
      'chat.suggest2Short': '看结构',
      'chat.suggest3Short': '写测试',
      'chat.suggestTitle': '可以这样问',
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
      'session.archive': 'Archive',
      'session.unarchive': 'Unarchive',
      'session.deleteConfirm': 'Delete conversation “{title}” and all its messages? This cannot be undone.',
      'session.deleteManyConfirm': 'Delete the {count} selected conversations and all their messages? This cannot be undone.',
      'session.deleteManyPartial': 'Deleted {deleted} conversations; {failed} failed.',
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
      'message.copy': 'Copy',
      'message.copied': 'Copied',
      'message.copyFailed': 'Copy failed',
      'message.toolsRunning': 'Running tools',
      'composer.placeholder': 'Message Hermes… (Enter sends, Shift+Enter adds a line)',
      'composer.send': 'Send',
      'composer.sending': 'Sending…',
      'composer.hint': 'Enter sends · Shift+Enter adds a line · Runs through the Hermes CLI, tools that need interactive approval may not run',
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
      'job.queueAborted': 'No session was created; queued messages were not sent',
      'chat.tab': 'Chat',
      'chat.sessionsTab': 'Sessions',
      'chat.statsTab': 'Stats',
      'chat.contextMenu': 'Conversation actions',
      'chat.select': 'Select conversations',
      'chat.selectDone': 'Exit selection',
      'chat.selectAll': 'Select all',
      'chat.selectNone': 'Clear selection',
      'chat.selectAllShort': 'All',
      'chat.selectNoneShort': 'Clear',
      'chat.selectedCount': '{count} selected',
      'chat.deleteSelected': 'Delete selected',
      'chat.deleteSelectedShort': 'Delete',
      'stats.sources': 'Session sources',
      'stats.models': 'Model usage',
      'stats.noSources': 'No source data',
      'stats.noModels': 'No model data',
      'stats.running': '{count} running',
      'chat.new': 'New conversation',
      'chat.newHint': 'Type a message to talk to Hermes directly. The first message creates a new Hermes session.',
      'chat.empty': 'Talk directly to Hermes',
      'chat.emptyHint': 'Sending the first message creates and opens a new Hermes session automatically.',
      'chat.cronReadOnly': 'Scheduled (cron) sessions are read-only. Start a new conversation to chat with Hermes.',
      'chat.cronReadOnlyPlaceholder': 'Read-only scheduled session',
      'chat.streaming': 'Hermes is replying…',
      'chat.streamingQueue': 'Hermes is replying… (Enter queues the next message)',
      'chat.toolRunning': 'Running {name}…',
      'chat.queued': 'Queued…',
      'chat.queueSend': 'Queue',
      'chat.stop': 'Stop',
      'chat.busyElsewhere': 'Another conversation is replying…',
      'chat.openSession': 'Open in sessions',
      'chat.openInChat': 'Open in chat',
      'chat.cwd': 'Working directory (optional)',
      'chat.cwdPlaceholder': 'Empty uses the home directory',
      'chat.loadError': 'Failed to load conversation: {message}',
      'chat.loading': 'Reading conversation…',
      'chat.scrollBottom': 'Jump to latest',
      'chat.openRail': 'Conversation history',
      'chat.railSearch': 'Search conversations…',
      'chat.allSessions': 'All {count} conversations',
      'chat.noSessions': 'No conversation history yet',
      'chat.suggest1': 'Show me the files in the current directory',
      'chat.suggest2': 'Explain the structure of this project',
      'chat.suggest3': 'Write a unit test for my latest change',
      'chat.suggest1Short': 'Files',
      'chat.suggest2Short': 'Structure',
      'chat.suggest3Short': 'Tests',
      'chat.suggestTitle': 'Try asking',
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

    function isSubmitEnter(event) {
      if (!event || event.shiftKey) return false
      if (event.isComposing || event.nativeEvent?.isComposing) return false
      return event.key === 'Enter' || event.keyCode === 13
    }

    function sessionTitle(session, tt) {
      return session.title || shortText(session.preview, 64) || tt('session.untitled')
    }

    async function copyText(value) {
      const text = String(value ?? '')
      if (!text) return false
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(text)
          return true
        }
      } catch {
        /* fall through to the selection based fallback */
      }
      try {
        if (typeof document === 'undefined' || typeof document.execCommand !== 'function') return false
        const area = document.createElement('textarea')
        area.value = text
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.top = '-1000px'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(area)
        return Boolean(ok)
      } catch {
        return false
      }
    }

    function safeHref(value) {
      const href = String(value || '').trim()
      return /^(https?:\/\/|mailto:)/i.test(href) ? href : null
    }

    function inlineNodes(text, prefix = 'md', depth = 0) {
      const source = String(text ?? '')
      if (!source || depth > 4) return [source]
      const pattern = /(`[^`\n]+`|\*\*[^*\n]+\*\*|~~[^~\n]+~~|\[[^\]\n]+\]\([^)\s]+\)|\*[^*\n]+\*|_[^_\n]+_)/g
      const nodes = []
      let match
      let index = 0
      let cursor = 0
      while ((match = pattern.exec(source)) !== null) {
        if (match.index > cursor) nodes.push(source.slice(cursor, match.index))
        const token = match[0]
        const key = `${prefix}-${index++}`
        if (token.startsWith('`')) {
          nodes.push(h('code', { key, className: 'dh-md-code' }, token.slice(1, -1)))
        } else if (token.startsWith('**')) {
          nodes.push(h('strong', { key }, inlineNodes(token.slice(2, -2), key, depth + 1)))
        } else if (token.startsWith('~~')) {
          nodes.push(h('del', { key }, inlineNodes(token.slice(2, -2), key, depth + 1)))
        } else if (token.startsWith('[')) {
          const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token)
          const href = link ? safeHref(link[2]) : null
          if (href) {
            nodes.push(h('a', { key, href, target: '_blank', rel: 'noreferrer noopener' }, inlineNodes(link[1], key, depth + 1)))
          } else {
            nodes.push(token)
          }
        } else if (token.startsWith('_')) {
          const before = source[match.index - 1] || ''
          const after = source[match.index + token.length] || ''
          if (/[A-Za-z0-9]/.test(before) || /[A-Za-z0-9]/.test(after)) {
            nodes.push(token)
          } else {
            nodes.push(h('em', { key }, inlineNodes(token.slice(1, -1), key, depth + 1)))
          }
        } else {
          nodes.push(h('em', { key }, inlineNodes(token.slice(1, -1), key, depth + 1)))
        }
        cursor = match.index + token.length
      }
      if (cursor < source.length) nodes.push(source.slice(cursor))
      return nodes
    }

    function markdownBlocks(value) {
      const lines = String(value ?? '').replace(/\r\n?/g, '\n').split('\n')
      const blocks = []
      const isTableSeparator = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(line)
      const isBlockStart = (line) => (
        /^\s*```/.test(line)
        || /^\s{0,3}#{1,6}\s+/.test(line)
        || /^\s{0,3}>\s?/.test(line)
        || /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)
        || /^\s*(?:[-*+]|\d+[.)])\s+/.test(line)
      )
      let i = 0
      while (i < lines.length) {
        const line = lines[i]
        const fence = /^\s*```([\w+-]*)\s*$/.exec(line)
        if (fence) {
          const code = []
          i += 1
          while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
            code.push(lines[i])
            i += 1
          }
          if (i < lines.length) i += 1
          blocks.push({ type: 'code', lang: fence[1] || '', text: code.join('\n') })
          continue
        }
        if (!line.trim()) {
          i += 1
          continue
        }
        const heading = /^\s{0,3}(#{1,6})\s+(.*)$/.exec(line)
        if (heading) {
          blocks.push({ type: 'heading', level: heading[1].length, text: heading[2].trim() })
          i += 1
          continue
        }
        if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
          blocks.push({ type: 'hr' })
          i += 1
          continue
        }
        if (/^\s{0,3}>\s?/.test(line)) {
          const quote = []
          while (i < lines.length && /^\s{0,3}>\s?/.test(lines[i])) {
            quote.push(lines[i].replace(/^\s{0,3}>\s?/, ''))
            i += 1
          }
          blocks.push({ type: 'quote', text: quote.join('\n') })
          continue
        }
        if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
          const cellsOf = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim())
          const head = cellsOf(line)
          i += 2
          const rows = []
          while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
            rows.push(cellsOf(lines[i]))
            i += 1
          }
          blocks.push({ type: 'table', head, rows })
          continue
        }
        const item = /^(\s*)(?:([-*+])|(\d+)[.)])\s+(.*)$/.exec(line)
        if (item) {
          const ordered = Boolean(item[3])
          const baseIndent = item[1].length
          const items = []
          while (i < lines.length) {
            const current = /^(\s*)(?:([-*+])|(\d+)[.)])\s+(.*)$/.exec(lines[i])
            if (!current) {
              if (items.length > 0 && lines[i].trim() && !isBlockStart(lines[i])) {
                items[items.length - 1].text += `\n${lines[i].trim()}`
                i += 1
                continue
              }
              break
            }
            if (current[1].length < baseIndent) break
            if (Boolean(current[3]) !== ordered) break
            items.push({ text: current[4] })
            i += 1
          }
          blocks.push({ type: 'list', ordered, items })
          continue
        }
        const paragraph = []
        while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) {
          if (lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) break
          paragraph.push(lines[i])
          i += 1
        }
        if (paragraph.length === 0) {
          paragraph.push(lines[i])
          i += 1
        }
        blocks.push({ type: 'paragraph', text: paragraph.join('\n') })
      }
      return blocks
    }

    function withLineBreaks(text, prefix) {
      const pieces = []
      String(text ?? '').split('\n').forEach((line, index) => {
        if (index > 0) pieces.push(h('br', { key: `${prefix}-br-${index}` }))
        pieces.push(...inlineNodes(line, `${prefix}-${index}`))
      })
      return pieces
    }

    function CodeBlock({ block, tt }) {
      const [copied, setCopied] = useState(false)
      const copy = async () => {
        const ok = await copyText(block.text)
        if (!ok) return
        setCopied(true)
        setTimeout(() => setCopied(false), 1400)
      }
      return h('div', { className: 'dh-md-codeblock' },
        h('div', { className: 'dh-md-codebar' },
          h('span', { className: 'dh-md-lang' }, block.lang || 'text'),
          h(IconButton, {
            label: copied ? EN['message.copied'] : EN['message.copy'],
            className: 'dh-md-copy',
            onClick: () => void copy(),
          }, h(copied ? IconCheck : IconCopy, { size: 16 }))),
        h('pre', { className: 'dh-md-pre' }, h('code', null, block.text)))
    }

    function MarkdownText({ text, className, tt }) {
      const blocks = useMemo(() => markdownBlocks(text), [text])
      if (!text) return null
      return h('div', { className: `dh-md ${className || ''}`.trim() },
        blocks.map((block, index) => {
          if (block.type === 'code') return h(CodeBlock, { key: index, block, tt })
          if (block.type === 'heading') {
            return h('div', {
              key: index,
              className: 'dh-md-heading',
              'data-level': block.level,
              role: 'heading',
              'aria-level': Math.min(6, block.level + 1),
            }, withLineBreaks(block.text, `h${index}`))
          }
          if (block.type === 'hr') return h('hr', { key: index, className: 'dh-md-hr' })
          if (block.type === 'quote') {
            return h('blockquote', { key: index, className: 'dh-md-quote' }, withLineBreaks(block.text, `q${index}`))
          }
          if (block.type === 'table') {
            return h('div', { key: index, className: 'dh-md-tablewrap' },
              h('table', { className: 'dh-md-table' },
                h('thead', null, h('tr', null, block.head.map((cell, cellIndex) =>
                  h('th', { key: cellIndex }, withLineBreaks(cell, `th${index}-${cellIndex}`))))),
                h('tbody', null, block.rows.map((row, rowIndex) =>
                  h('tr', { key: rowIndex }, row.map((cell, cellIndex) =>
                    h('td', { key: cellIndex }, withLineBreaks(cell, `td${index}-${rowIndex}-${cellIndex}`))))))))
          }
          if (block.type === 'list') {
            return h(block.ordered ? 'ol' : 'ul', { key: index, className: 'dh-md-list' },
              block.items.map((entry, itemIndex) =>
                h('li', { key: itemIndex }, withLineBreaks(entry.text, `li${index}-${itemIndex}`))))
          }
          return h('p', { key: index }, withLineBreaks(block.text, `p${index}`))
        }))
    }

    function CopyButton({ text, tt }) {
      const [copied, setCopied] = useState(false)
      if (!text) return null
      const copy = async (event) => {
        event?.stopPropagation?.()
        const ok = await copyText(text)
        if (!ok) return
        setCopied(true)
        setTimeout(() => setCopied(false), 1400)
      }
      return h(IconButton, {
        label: copied ? EN['message.copied'] : EN['message.copy'],
        className: 'dh-msg-copy',
        onClick: (event) => void copy(event),
      }, h(copied ? IconCheck : IconCopy, { size: 16 }))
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
      const px = typeof size === 'number' && Number.isFinite(size) && size > 0 ? size : 16
      return h('svg', {
        width: px,
        height: px,
        viewBox: '0 0 36 36',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        style: { display: 'block', flex: 'none' },
      },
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

    function IconCopy({ size }) {
      return h(Icon, { size },
        h('rect', { x: 5.6, y: 5.6, width: 7.2, height: 7.2, rx: 1.6 }),
        h('path', { d: 'M10.4 5.6V4.4A1.4 1.4 0 0 0 9 3H4.4A1.4 1.4 0 0 0 3 4.4V9a1.4 1.4 0 0 0 1.4 1.4h1.2' }))
    }

    function IconArrowDown({ size }) {
      return h(Icon, { size },
        h('path', { d: 'M8 3.2v9.2' }),
        h('path', { d: 'M4.2 8.8 8 12.6l3.8-3.8' }))
    }

    function IconSend({ size }) {
      return h(Icon, { size },
        h('path', { d: 'M8 13V3' }),
        h('path', { d: 'M4.5 6.5 8 3l3.5 3.5' }))
    }

    function IconCheck({ size }) {
      return h(Icon, { size }, h('path', { d: 'M3.2 8.4 6.6 11.8 12.8 4.8' }))
    }

    function IconChevronUp({ size }) {
      return h(Icon, { size }, h('path', { d: 'M3.5 10 8 5.5 12.5 10' }))
    }

    function IconList({ size }) {
      return h(Icon, { size }, h('path', { d: 'M3 4.5h10M3 8h10M3 11.5h10' }))
    }

    function IconMore({ size }) {
      return h(Icon, { size },
        h('circle', { cx: 3.5, cy: 8, r: 1, fill: 'currentColor', stroke: 'none' }),
        h('circle', { cx: 8, cy: 8, r: 1, fill: 'currentColor', stroke: 'none' }),
        h('circle', { cx: 12.5, cy: 8, r: 1, fill: 'currentColor', stroke: 'none' }))
    }

    function IconSelect({ size }) {
      return h(Icon, { size },
        h('rect', { x: 2.5, y: 2.5, width: 11, height: 11, rx: 2.5 }),
        h('path', { d: 'm5.3 8.1 1.8 1.8 3.6-4' }))
    }

    function IconFolder({ size }) {
      return h(Icon, { size },
        h('path', { d: 'M2.6 4.3a1.2 1.2 0 0 1 1.2-1.2h3.1l1.4 1.6h4.9a1.2 1.2 0 0 1 1.2 1.2v5.8a1.2 1.2 0 0 1-1.2 1.2H3.8a1.2 1.2 0 0 1-1.2-1.2V4.3Z' }))
    }

    function IconChart({ size }) {
      return h(Icon, { size },
        h('path', { d: 'M3 13V9.5M6.5 13V6M10 13V3.5M13.5 13V8' }))
    }

    function IconButton({ label, title, className, children, ...rest }) {
      const tooltip = title ?? label
      return h('button', {
        type: 'button',
        className: className ? `dh-icon-btn ${className}` : 'dh-icon-btn',
        title: tooltip,
        'aria-label': label,
        ...rest,
      }, children)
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
              h(IconButton, {
                label: 'Start gateway',
                className: 'dh-icon-btn-framed',
                disabled: busy || running,
                onClick: () => onControl('start'),
              }, h(IconPlay, { size: 16 })),
              h(IconButton, {
                label: 'Stop gateway',
                className: 'dh-icon-btn-framed',
                disabled: busy || !running,
                onClick: () => onControl('stop'),
              }, h(IconStop, { size: 16 })),
              h(IconButton, {
                label: 'Restart gateway',
                className: 'dh-icon-btn-framed',
                disabled: busy || state === 'unknown',
                onClick: () => onControl('restart'),
              }, h(IconRefresh, { size: 16 })))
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
          h(IconButton, {
            label: EN['job.cancel'],
            className: 'dh-icon-btn-danger',
            disabled: Boolean(cancellingIds[job.id]),
            onClick: () => onCancel(job.id),
          }, h(IconClose, { size: 16 })))))
    }

    function ChatRail({ sessions, currentId, jobs, gateway, busy, tt, onNew, onSelect, onShowAll, onPin, onRename, onArchive, onDelete, onDeleteMany, open, onClose }) {
      const [query, setQuery] = useState('')
      const [menu, setMenu] = useState(null)
      const [selecting, setSelecting] = useState(false)
      const [selected, setSelected] = useState(() => new Set())
      const [deleting, setDeleting] = useState(false)
      const menuRef = useRef(null)
      const openMenu = (event, session, anchor = false) => {
        event.preventDefault()
        event.stopPropagation?.()
        const rect = event.currentTarget?.getBoundingClientRect?.()
        const usePointer = !anchor && Number.isFinite(event.clientX) && event.clientX > 0
        const x = usePointer ? event.clientX : (rect ? rect.left + (anchor ? 0 : 24) : 8)
        const y = usePointer ? event.clientY : (rect ? rect.top + (anchor ? (rect.height || 0) : 24) : 8)
        setMenu({ x, y, sessionId: session.id })
      }
      useEffect(() => {
        if (!menu) return
        const close = (event) => {
          if (event && event.target && typeof event.target.closest === 'function' && event.target.closest('.dh-context-menu')) return
          setMenu(null)
        }
        const onKey = (event) => { if (event.key === 'Escape') setMenu(null) }
        document.addEventListener('mousedown', close)
        document.addEventListener('pointerdown', close)
        document.addEventListener('keydown', onKey)
        window.addEventListener('blur', close)
        return () => {
          document.removeEventListener('mousedown', close)
          document.removeEventListener('pointerdown', close)
          document.removeEventListener('keydown', onKey)
          window.removeEventListener('blur', close)
        }
      }, [menu])
      useEffect(() => {
        if (menu) menuRef.current?.querySelector('button')?.focus?.()
      }, [menu])
      useEffect(() => {
        if (!selecting) return
        const onKey = (event) => {
          if (event.key === 'Escape') {
            setSelecting(false)
            setSelected(new Set())
            setMenu(null)
          }
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
      }, [selecting])
      const activeSessionIds = useMemo(() => {
        const set = new Set()
        for (const job of jobs || []) {
          if ((job.status === 'queued' || job.status === 'running') && job.sessionId) set.add(job.sessionId)
        }
        return set
      }, [jobs])
      const visible = useMemo(() => {
        const needle = query.trim().toLowerCase()
        return [...(sessions || [])]
          .filter((session) => !session.archived)
          .filter((session) => {
            if (!needle) return true
            return [
              session.id,
              session.title || '',
              session.displayName || '',
              session.source || '',
              session.model || '',
              session.preview || '',
              session.lastUserPreview || '',
              session.cwd || '',
            ].join('\n').toLowerCase().includes(needle)
          })
          .sort((a, b) => {
            if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
            return (b.lastActivityAt || b.startedAt || 0) - (a.lastActivityAt || a.startedAt || 0)
          })
          .slice(0, 80)
      }, [sessions, query])
      useEffect(() => {
        if (!selecting) return
        const allowed = new Set(visible.map((session) => session.id))
        setSelected((previous) => {
          let changed = false
          const next = new Set()
          for (const id of previous) {
            if (allowed.has(id)) next.add(id)
            else changed = true
          }
          return changed ? next : previous
        })
      }, [selecting, visible])
      const allSelected = visible.length > 0 && visible.every((session) => selected.has(session.id))
      const toggleSelecting = () => {
        if (selecting) {
          setSelecting(false)
          setSelected(new Set())
          setMenu(null)
          return
        }
        setSelecting(true)
        setSelected(new Set())
        setMenu(null)
      }
      const toggleSelected = (id) => {
        setSelected((previous) => {
          const next = new Set(previous)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      }
      const toggleSelectAll = () => {
        setSelected(allSelected ? new Set() : new Set(visible.map((session) => session.id)))
      }
      const deleteSelected = async () => {
        if (!selected.size || deleting) return
        const ids = [...selected]
        setDeleting(true)
        try {
          const done = await onDeleteMany?.(ids)
          if (done === false) return
          setSelected(new Set())
          setSelecting(false)
        } finally {
          setDeleting(false)
        }
      }
      const gatewayState = gateway?.state || 'unknown'
      const activeCount = (sessions || []).filter((session) => !session.archived).length
      const menuSession = menu ? (sessions || []).find((session) => session.id === menu.sessionId) || null : null
      const menuLeft = menu && typeof window !== 'undefined' ? Math.max(8, Math.min(menu.x, window.innerWidth - 220)) : menu?.x
      const menuTop = menu && typeof window !== 'undefined' ? Math.max(8, Math.min(menu.y, window.innerHeight - 230)) : menu?.y
      return h('aside', { className: 'dh-rail', 'data-open': open ? 'true' : 'false', 'data-selecting': selecting ? 'true' : 'false' },
        h('div', { className: 'dh-rail-top' },
          h('div', { className: 'dh-rail-searchwrap' },
            h('span', { className: 'dh-rail-search-icon' }, h(IconSearch, { size: 14 })),
            h('input', {
              className: 'dh-rail-search',
              value: query,
              placeholder: tt('chat.railSearch'),
              'aria-label': tt('chat.railSearch'),
              onChange: (event) => setQuery(event.target.value),
            })),
          h(IconButton, {
            label: selecting ? EN['chat.selectDone'] : EN['chat.select'],
            className: 'dh-rail-select-btn',
            'data-active': selecting ? 'true' : 'false',
            'aria-pressed': selecting ? 'true' : 'false',
            onClick: toggleSelecting,
          }, h(IconSelect, { size: 16 })),
          h(IconButton, {
            label: EN['chat.new'],
            className: 'dh-rail-new-btn',
            disabled: busy,
            onClick: () => {
              onNew()
              onClose?.()
            },
          }, h(IconPlus, { size: 16 }))),
        selecting
          ? h('div', { className: 'dh-rail-selectbar' },
              h('div', { className: 'dh-rail-selectbar-top' },
                h('button', {
                  type: 'button',
                  className: 'dh-rail-selectall',
                  title: allSelected ? tt('chat.selectNone') : tt('chat.selectAll'),
                  'aria-label': allSelected ? tt('chat.selectNone') : tt('chat.selectAll'),
                  'aria-pressed': allSelected ? 'true' : 'false',
                  onClick: toggleSelectAll,
                },
                  h('span', {
                    className: 'dh-rail-check',
                    'data-checked': allSelected ? 'true' : 'false',
                    'aria-hidden': 'true',
                  }, allSelected ? h(IconCheck, { size: 11 }) : null),
                  h('span', null, tt(allSelected ? 'chat.selectNoneShort' : 'chat.selectAllShort'))),
                h('span', { className: 'dh-rail-selectcount', 'aria-live': 'polite' }, tt('chat.selectedCount', { count: selected.size }))),
              h('button', {
                type: 'button',
                className: 'dh-rail-delete-btn',
                title: tt('chat.deleteSelected'),
                'aria-label': tt('chat.deleteSelected'),
                disabled: selected.size === 0 || deleting,
                onClick: () => { void deleteSelected() },
              },
                h(IconTrash, { size: 14 }),
                h('span', null, tt('chat.deleteSelectedShort'))))
          : null,
        h('div', { className: 'dh-rail-list', role: 'navigation', 'aria-label': tt('chat.openRail') },
          visible.map((session) => h('div', {
            key: session.id,
            className: 'dh-rail-item-wrap',
          },
          h('button', {
            type: 'button',
            className: 'dh-rail-item',
            'data-active': session.id === currentId ? 'true' : 'false',
            'data-running': activeSessionIds.has(session.id) ? 'true' : 'false',
            'data-status': session.status || 'unknown',
            'data-selected': selecting ? (selected.has(session.id) ? 'true' : 'false') : undefined,
            'aria-pressed': selecting ? (selected.has(session.id) ? 'true' : 'false') : undefined,
            title: sessionTitle(session, tt),
            onContextMenu: (event) => {
              if (selecting) {
                event.preventDefault()
                event.stopPropagation?.()
                return
              }
              openMenu(event, session)
            },
            onClick: () => {
              if (selecting) {
                toggleSelected(session.id)
                return
              }
              onSelect(session.id)
              onClose?.()
            },
          },
          h('span', { className: 'dh-rail-item-top' },
            selecting
              ? h('span', {
                  className: 'dh-rail-check',
                  'data-checked': selected.has(session.id) ? 'true' : 'false',
                  'aria-hidden': 'true',
                }, selected.has(session.id) ? h(IconCheck, { size: 11 }) : null)
              : null,
            activeSessionIds.has(session.id) ? h('span', { className: 'dh-rail-run', 'aria-hidden': 'true' }) : null,
            h('span', { className: 'dh-rail-title' }, sessionTitle(session, tt)),
            session.pinned ? h('span', { className: 'dh-rail-pin', title: tt('session.pinned') }, h(IconPin, { size: 11 })) : null,
            h('span', { className: 'dh-rail-time' }, formatTime(session.lastActivityAt || session.startedAt))),
          h('span', { className: 'dh-rail-meta' },
            h('span', {
              className: 'dh-rail-status',
              'data-tone': STATUS_TONE[session.status] || 'muted',
              title: tt(`session.status.${session.status}`),
            },
            h('span', { className: 'dh-rail-status-dot', 'aria-hidden': 'true' }),
            tt(`session.status.${session.status}`)),
            session.source ? h('span', { className: 'dh-rail-source' }, session.source) : null),
          h('span', {
            className: 'dh-rail-preview-text',
            title: session.preview || tt('session.previewEmpty'),
          }, session.preview || tt('session.previewEmpty'))),
          selecting
            ? null
            : h(IconButton, {
                label: EN['chat.contextMenu'],
                className: 'dh-rail-more-btn',
                onClick: (event) => openMenu(event, session, true),
              }, h(IconMore, { size: 16 })))),
          !visible.length
            ? h('div', { className: 'dh-rail-empty' }, query.trim() ? tt('filter.empty') : tt('chat.noSessions'))
            : null),
        h('div', { className: 'dh-rail-foot' },
          h('div', { className: 'dh-rail-foot-row' },
            h(IconButton, {
              label: EN['chat.statsTab'],
              onClick: onShowAll,
            }, h(IconList, { size: 16 })),
            h('span', { className: 'dh-rail-foot-label' }, tt('chat.allSessions', { count: activeCount }))),
          h('div', { className: 'dh-rail-gateway' },
            h('span', { className: 'dh-dot', 'data-tone': STATE_TONE[gatewayState] || 'muted' }),
            tt(`gateway.state.${gatewayState}`))),
        menuSession
          ? h('div', {
              ref: menuRef,
              className: 'dh-context-menu',
              role: 'menu',
              'aria-label': tt('chat.contextMenu'),
              'data-dh-context-menu': 'true',
              style: { left: menuLeft, top: menuTop },
              onMouseDown: (event) => event.stopPropagation(),
              onContextMenu: (event) => event.preventDefault(),
            },
            h('button', { type: 'button', role: 'menuitem', className: 'dh-context-item', onClick: () => {
              setMenu(null)
              onPin?.(menuSession)
            } }, tt(menuSession.pinned ? 'session.unpin' : 'session.pin')),
            h('button', { type: 'button', role: 'menuitem', className: 'dh-context-item', onClick: () => {
              setMenu(null)
              onRename?.(menuSession)
            } }, tt('session.rename')),
            h('button', { type: 'button', role: 'menuitem', className: 'dh-context-item', onClick: () => {
              setMenu(null)
              onArchive?.(menuSession)
            } }, tt(menuSession.archived ? 'session.unarchive' : 'session.archive')),
            h('button', { type: 'button', role: 'menuitem', className: 'dh-context-item dh-context-danger', onClick: () => {
              setMenu(null)
              onDelete?.(menuSession)
            } }, tt('session.delete')))
          : null)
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
      const isUser = message.role === 'user'
      const roleLabel = isUser ? tt('message.user') : tt('message.assistant')
      const kindLabel = message.displayKind === 'steer'
        ? tt('message.steer')
        : message.displayKind === 'internal_notification' ? tt('message.internal') : null
      return h('article', {
        className: `dh-msg dh-msg-${message.role}`,
        'data-kind': message.displayKind || undefined,
      },
      h('div', { className: 'dh-msg-head' },
        isUser ? null : h('span', { className: 'dh-avatar', 'aria-hidden': 'true' }, h(IconHermes, { size: 13 })),
        h('span', { className: 'dh-role' }, roleLabel),
        kindLabel ? h('span', { className: 'dh-kind' }, kindLabel) : null,
        h('span', { className: 'dh-muted dh-msg-time' }, formatTime(message.timestamp)),
        h(CopyButton, { text: message.text, tt })),
      message.reasoning
        ? h('details', { className: 'dh-reasoning' },
            h('summary', null, tt('message.reasoning')),
            h('pre', null, message.reasoning))
        : null,
      message.toolCalls?.length
        ? h('div', { className: 'dh-toolcalls' }, tt('message.toolCalls', { tools: message.toolCalls.join(', ') }))
        : null,
      message.text
        ? h(MarkdownText, { text: message.text, className: 'dh-text', tt })
        : (message.toolCalls?.length ? null : h('div', { className: 'dh-muted' }, tt('message.empty'))),
      message.truncated ? h('div', { className: 'dh-muted dh-small' }, tt('message.truncated')) : null)
    }

    function ChatView({
      sessionId,
      jobId,
      setJobId,
      pendingText,
      pendingOrigin,
      setPendingText,
      setPendingOrigin,
      cwd,
      setCwd,
      jobs,
      source,
      refreshToken,
      notice,
      clearNotice,
      ghost,
      followups,
      onQueueFollowup,
      chatBusy,
      chatDispatching,
      tt,
      onNewChat,
      onOpenSession,
      onOpenRail,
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
      const [pinBusy, setPinBusy] = useState(false)
      const [atBottom, setAtBottom] = useState(true)
      const scrollRef = useRef(null)
      const composerRef = useRef(null)
      const atBottomRef = useRef(true)
      const pendingPrependRef = useRef(null)
      const sentFirstRef = useRef(false)

      const activeJob = useMemo(() => {
        const list = jobs || []
        const active = (job) => job.status === 'queued' || job.status === 'running'
        const viewingPending = pendingOrigin === null ? sessionId === null : pendingOrigin === sessionId
        if (jobId) {
          const tracked = list.find((job) => job.id === jobId)
          if (tracked && active(tracked) && viewingPending) return tracked
        }
        if (sessionId) return list.find((job) => active(job) && job.sessionId === sessionId) || null
        return null
      }, [jobs, jobId, sessionId, pendingOrigin])
      const busy = Boolean(activeJob)
      const busyElsewhere = !busy && Boolean(chatBusy)
      const visibleFollowups = (followups || []).filter((entry) => entry.origin === (sessionId ?? null))
      const queueAllowed = Boolean(activeJob) && jobId === activeJob.id && !sending
      const hasQueued = visibleFollowups.length > 0
      const canSendOrQueue = !busyElsewhere && !chatDispatching && (!activeJob || queueAllowed || hasQueued)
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
        setAtBottom(true)
        pendingPrependRef.current = null
        if (!sessionId) {
          setDetail({ id: null, session: null, messages: [], hasMore: false, loading: false, error: null })
          return
        }
        setDetail({ id: sessionId, session: null, messages: [], hasMore: false, loading: true, error: null })
        void loadLatest()
      }, [sessionId, loadLatest])

      useEffect(() => {
        if (refreshToken > 0 && sessionId) void loadLatest()
      }, [refreshToken, sessionId, loadLatest])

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
        if (previous && previous !== activeJobKey && sessionId) void loadLatest()
      }, [activeJobKey, sessionId, loadLatest])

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
      }, [detail.loading, detail.messages.length, activeJob?.partialText, pendingText, visibleFollowups.length])

      useEffect(() => {
        const element = composerRef.current
        if (!element) return
        element.style.height = 'auto'
        const height = Math.min(200, Math.max(44, element.scrollHeight || 44))
        element.style.height = `${height}px`
        element.style.overflowY = (element.scrollHeight || 0) > 200 ? 'auto' : 'hidden'
      }, [draft])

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
        if (!message.trim() || sending || !canSendOrQueue || readOnly) return
        setSendError(null)
        clearNotice?.()
        if (activeJob || hasQueued) {
          if (!onQueueFollowup) return
          onQueueFollowup(message, sessionId ?? null)
          setDraft('')
          atBottomRef.current = true
          composerRef.current?.focus?.()
          return
        }
        setSending(true)
        try {
          const body = sessionId
            ? { op: 'send', id: sessionId, message }
            : { op: 'send', message, cwd: cwd.trim() || undefined }
          const payload = await postOp(body)
          setDraft('')
          if (!sessionId) sentFirstRef.current = true
          if (!sessionId) setCwd('')
          composerRef.current?.focus?.()
          setPendingText(message)
          setPendingOrigin(sessionId ?? null)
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

      const togglePin = async () => {
        const current = detail.session
        if (!current || pinBusy) return
        setPinBusy(true)
        setSendError(null)
        try {
          const payload = await postOp({ op: 'pin', id: current.id, pinned: !current.pinned })
          setDetail((previous) => (
            previous.id === current.id && previous.session
              ? { ...previous, session: { ...previous.session, pinned: Boolean(payload.pinned) } }
              : previous
          ))
          await source.load()
        } catch (caught) {
          setSendError(caught instanceof Error ? caught.message : String(caught))
        } finally {
          setPinBusy(false)
        }
      }

      const detailMatches = detail.id === (sessionId ?? null)
      const loading = detail.loading || !detailMatches
      const session = detailMatches ? detail.session : null
      const readOnly = session?.source === 'cron'
      const messages = detailMatches ? detail.messages : []
      const sessionLabel = session ? sessionTitle(session, tt) : tt('chat.new')
      const viewingOrigin = pendingOrigin === null ? sessionId === null : pendingOrigin === sessionId
      const pendingStored = Boolean(pendingText) && messages.some((message, index) => (
        message.role === 'user'
        && String(message.text || '').trim() === String(pendingText || '').trim()
        && index >= messages.length - 8
      ))
      const showPending = Boolean(pendingText) && viewingOrigin && !pendingStored
      const ghostText = ghost && ghost.sessionId === sessionId ? String(ghost.text || '') : ''
      const ghostVisible = Boolean(ghostText) && (
        loading || !messages.some((message) => (
          message.role === 'assistant' && String(message.text || '').trim() === ghostText.trim()
        ))
      )
      const ghostUserVisible = ghostVisible && Boolean(ghost?.userText) && !messages.some((message) => (
        message.role === 'user' && String(message.text || '').trim() === String(ghost.userText || '').trim()
      ))
      const hasContent = messages.length > 0 || showPending || Boolean(activeJob) || ghostVisible || visibleFollowups.length > 0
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
      const suggestions = ['chat.suggest1', 'chat.suggest2', 'chat.suggest3']
      const showHero = !sessionId && !hasContent && !loading && !detail.error

      useEffect(() => {
        if (showHero || !sentFirstRef.current) return
        sentFirstRef.current = false
        composerRef.current?.focus?.()
      }, [showHero])

      return h('div', { className: 'dh-chat', 'data-phase': showHero ? 'hero' : 'active' },
        h('div', { className: 'dh-chat-head' },
          h('div', { className: 'dh-chat-title-wrap' },
            h('div', { className: 'dh-chat-title-row' },
              onOpenRail
                ? h(IconButton, {
                    label: EN['chat.openRail'],
                    className: 'dh-rail-toggle',
                    onClick: onOpenRail,
                  }, h(IconMessage, { size: 16 }))
                : null,
              h('div', { className: 'dh-chat-title', title: sessionLabel }, sessionLabel),
              session?.pinned ? h(Pill, { tone: 'brand' }, tt('session.pinned')) : null),
            h('div', { className: 'dh-chat-sub' }, contextLine)),
          session
            ? h('div', { className: 'dh-chat-actions' },
                h(IconButton, {
                  label: EN[session.pinned ? 'session.unpin' : 'session.pin'],
                  disabled: pinBusy,
                  onClick: () => void togglePin(),
                }, h(IconPin, { size: 16 })),
                h(IconButton, {
                  label: EN['chat.openSession'],
                  onClick: () => onOpenSession?.(session.id),
                }, h(IconList, { size: 16 })))
            : null),
        showHero
          ? null
          : h('div', {
              className: 'dh-transcript dh-chat-transcript',
              ref: scrollRef,
              onScroll: (event) => {
                const element = event.currentTarget
                const nearBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 48
                atBottomRef.current = nearBottom
                setAtBottom((previous) => (previous === nearBottom ? previous : nearBottom))
              },
            },
            h('div', { className: 'dh-chat-column' },
        sessionId && loading && !session && !ghostVisible
          ? h('div', { className: 'dh-empty' }, tt('chat.loading'))
          : null,
        detailMatches && detail.error
          ? h('div', { className: 'dh-inline-error', role: 'status' },
              tt('chat.loadError', { message: detail.error }),
              ' ',
              h(IconButton, { label: EN['common.retry'], onClick: () => void loadLatest() }, h(IconRefresh, { size: 16 })),
              sessionId
                ? h(IconButton, { label: EN['panel.newChat'], disabled: busy, onClick: onNewChat }, h(IconPlus, { size: 16 }))
                : null)
          : null,
        !hasContent && !loading && !detail.error && sessionId
          ? h('div', { className: 'dh-empty' }, tt('session.empty'))
          : null,
        messages.map((message) => h(MessageRow, { key: message.id, message, tt })),
        ghostUserVisible
          ? h('article', { className: 'dh-msg dh-msg-user dh-msg-ghost' },
              h('div', { className: 'dh-msg-head' },
                h('span', { className: 'dh-role' }, tt('message.user'))),
              h(MarkdownText, { text: ghost.userText, className: 'dh-text', tt }))
          : null,
        ghostVisible
          ? h('article', { className: 'dh-msg dh-msg-assistant dh-msg-ghost' },
              h('div', { className: 'dh-msg-head' },
                h('span', { className: 'dh-avatar', 'aria-hidden': 'true' }, h(IconHermes, { size: 13 })),
                h('span', { className: 'dh-role' }, tt('message.assistant'))),
              h(MarkdownText, { text: ghostText, className: 'dh-text', tt }))
          : null,
        showPending
            ? h('article', { className: 'dh-msg dh-msg-user dh-msg-pending' },
              h('div', { className: 'dh-msg-head' },
                h('span', { className: 'dh-role' }, tt('message.user')),
                h('span', { className: 'dh-muted' }, activeJob?.status === 'queued' ? tt('chat.queued') : '')),
              h(MarkdownText, { text: pendingText, className: 'dh-text', tt }))
          : null,
        activeJob
          ? h('article', { className: 'dh-msg dh-msg-assistant dh-msg-streaming' },
              h('div', { className: 'dh-msg-head' },
                h('span', { className: 'dh-avatar', 'aria-hidden': 'true' }, h(IconHermes, { size: 13 })),
                h('span', { className: 'dh-role' }, tt('message.assistant')),
                h('span', { className: 'dh-kind' }, streamingLabel),
                h('span', { className: 'dh-stream-cursor', 'aria-hidden': 'true' }),
                activeJob.status !== 'queued'
                  ? h(IconButton, {
                      label: EN['chat.stop'],
                      className: 'dh-stream-cancel',
                      onClick: () => void cancel(),
                    }, h(IconStop, { size: 16 }))
                  : null),
              activeJob.tools?.length
                ? h('div', { className: 'dh-toolchip-row' },
                    activeJob.tools.slice(-6).map((tool, index) => h('span', {
                      key: `${tool.name}-${index}`,
                      className: 'dh-toolchip',
                      'data-done': tool.done ? 'true' : 'false',
                    }, tool.name)))
                : null,
              activeJob.partialText
                ? h(MarkdownText, { text: activeJob.partialText, className: 'dh-text', tt })
                : h('div', { className: 'dh-typing', 'aria-label': streamingLabel },
                    h('span'), h('span'), h('span')))
          : null,
        visibleFollowups.map((entry) => h('article', {
          key: entry.id,
          className: 'dh-msg dh-msg-user dh-msg-queued',
        },
        h('div', { className: 'dh-msg-head' },
          h('span', { className: 'dh-role' }, tt('message.user')),
          h('span', { className: 'dh-muted' }, tt('chat.queued'))),
        h(MarkdownText, { text: entry.text, className: 'dh-text', tt }))),
        detailMatches && detail.hasMore
          ? h(IconButton, {
              label: EN['session.loadMore'],
              className: 'dh-load-more',
              disabled: loadingEarlier,
              onClick: loadEarlier,
            }, h(IconChevronUp, { size: 16 }))
          : null)),
        h('div', { className: 'dh-composer-wrap' },
          showHero
            ? h('div', { className: 'dh-chat-home-head' },
                h('div', { className: 'dh-home-headline' },
                  h('span', { className: 'dh-home-mark', 'aria-hidden': 'true' }, h(IconHermes, { size: 34 })),
                  h('span', { className: 'dh-home-title' }, tt('chat.empty'))),
                h('div', { className: 'dh-home-sub' }, tt('chat.emptyHint')))
            : null,
          showHero
            ? h('div', { className: 'dh-composer-workspace' },
                h('span', { className: 'dh-composer-workspace-icon', 'aria-hidden': 'true' }, h(IconFolder, { size: 16 })),
                h('input', {
                  className: 'dh-cwd-input',
                  value: cwd,
                  placeholder: tt('chat.cwdPlaceholder'),
                  'aria-label': tt('chat.cwd'),
                  disabled: sending || busy || busyElsewhere,
                  onChange: (event) => setCwd(event.target.value),
                }))
            : null,
          !atBottom && hasContent
            ? h(IconButton, {
                label: EN['chat.scrollBottom'],
                className: 'dh-scroll-bottom',
                onClick: () => {
                  const element = scrollRef.current
                  if (!element) return
                  element.scrollTop = element.scrollHeight
                  atBottomRef.current = true
                  setAtBottom(true)
                },
              }, h(IconArrowDown, { size: 16 }))
            : null,
          notice ? h('div', { className: 'dh-inline-error', role: 'alert' }, notice) : null,
          sendError ? h('div', { className: 'dh-inline-error', role: 'alert' }, sendError) : null,
          readOnly ? h('div', { className: 'dh-composer-note', role: 'status' }, tt('chat.cronReadOnly')) : null,
          h('div', { className: 'dh-composer' },
            h('textarea', {
              ref: composerRef,
              className: 'dh-composer-input',
              rows: 1,
              value: draft,
              placeholder: readOnly
                ? tt('chat.cronReadOnlyPlaceholder')
                : busy
                  ? (queueAllowed ? tt('chat.streamingQueue') : tt('chat.streaming'))
                  : busyElsewhere ? tt('chat.busyElsewhere') : tt('composer.placeholder'),
              disabled: readOnly,
              onChange: (event) => setDraft(event.target.value),
              onKeyDown: (event) => {
                if (isSubmitEnter(event)) {
                  event.preventDefault()
                  void send()
                }
              },
            }),
            h('div', { className: 'dh-composer-row' },
              h('div', { className: 'dh-composer-tools' },
                h(IconButton, {
                  label: EN['panel.newChat'],
                  className: 'dh-composer-add',
                  disabled: chatBusy || (followups?.length ?? 0) > 0 || chatDispatching,
                  onClick: onNewChat,
                }, h(IconPlus, { size: 16 }))),
              h('div', { className: 'dh-composer-trailing' },
                activeJob
                  ? h(IconButton, {
                      label: EN['chat.stop'],
                      className: 'dh-icon-btn-danger dh-composer-stop',
                      onClick: () => void cancel(),
                    }, h(IconStop, { size: 16 }))
                  : null,
                (!activeJob || queueAllowed || hasQueued)
                  ? h(IconButton, {
                      label: sending
                        ? EN['composer.sending']
                        : (activeJob || hasQueued ? EN['chat.queueSend'] : EN['composer.send']),
                      className: 'dh-icon-btn-primary dh-composer-send',
                      disabled: sending || !canSendOrQueue || !draft.trim() || readOnly,
                      onClick: () => void send(),
                    }, h(IconSend, { size: 16 }))
                  : null))),
          showHero
            ? h('div', { className: 'dh-home-suggestions' },
                h('span', { className: 'dh-suggest-title' }, tt('chat.suggestTitle')),
                h('div', { className: 'dh-suggestions' },
                  suggestions.map((key) => h('button', {
                    key,
                    type: 'button',
                    className: 'dh-suggestion',
                    title: tt(key),
                    'aria-label': tt(key),
                    onClick: () => {
                      setDraft(tt(key))
                      composerRef.current?.focus?.()
                    },
                  }, tt(`${key}Short`)))))
            : null))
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
        if (!message.trim() || sendBusy || activeJob || readOnly) return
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
      const readOnly = session?.source === 'cron'
      const title = session ? sessionTitle(session, tt) : id
      const active = Boolean(activeJob)

      return h('div', { className: 'dh-detail' },
        h('div', { className: 'dh-detail-head' },
          h('div', { className: 'dh-detail-top' },
            h(IconButton, { label: EN['session.back'], onClick: onBack }, h(IconBack, { size: 16 })),
            h('div', { className: 'dh-detail-actions' },
              session
                ? h(React.Fragment, null,
                    h(IconButton, {
                      label: EN['chat.openInChat'],
                      disabled: Boolean(busyAction),
                      onClick: () => onOpenChat?.(id),
                    }, h(IconMessage, { size: 16 })),
                    h(IconButton, {
                      label: EN[session.pinned ? 'session.unpin' : 'session.pin'],
                      disabled: Boolean(busyAction),
                      onClick: togglePin,
                    }, h(IconPin, { size: 16 })),
                    h(IconButton, {
                      label: EN['session.rename'],
                      disabled: Boolean(busyAction),
                      onClick: () => {
                        setTitleDraft(session.title || '')
                        setEditingTitle(true)
                      },
                    }, h(IconPencil, { size: 16 })),
                    h(IconButton, {
                      label: busyAction === 'delete' ? EN['session.deleting'] : EN['session.delete'],
                      className: 'dh-icon-btn-danger',
                      disabled: Boolean(busyAction),
                      onClick: remove,
                    }, h(IconTrash, { size: 16 })))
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
                  h(IconButton, {
                    label: EN['session.renameSave'],
                    className: 'dh-icon-btn-primary',
                    disabled: Boolean(busyAction) || !titleDraft.trim(),
                    onClick: rename,
                  }, h(IconCheck, { size: 16 })),
                  h(IconButton, {
                    label: EN['session.renameCancel'],
                    disabled: Boolean(busyAction),
                    onClick: () => setEditingTitle(false),
                  }, h(IconClose, { size: 16 })))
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
                h(IconButton, { label: EN['common.retry'], onClick: () => void loadLatest() }, h(IconRefresh, { size: 16 })))
            : null,
          !detail.loading && detail.error && session
            ? h('div', { className: 'dh-inline-error', role: 'status' }, tt('panel.loadError', { message: detail.error }))
            : null,
          detail.messages.length === 0 && !detail.loading && !detail.error
            ? h('div', { className: 'dh-empty' }, tt('session.empty'))
            : detail.messages.map((message) => h(MessageRow, { key: message.id, message, tt })),
          detail.hasMore
            ? h(IconButton, {
                label: EN['session.loadMore'],
                className: 'dh-load-more',
                disabled: loadingEarlier,
                onClick: loadEarlier,
              }, h(IconChevronUp, { size: 16 }))
            : null),
        h('div', { className: 'dh-composer-wrap' },
          activeJob
            ? h('div', { className: 'dh-job-banner' },
                h('span', { className: 'dh-job-state' },
                  h('span', { className: 'dh-dot', 'data-tone': activeJob.status === 'running' ? 'brand' : 'warn' }),
                  activeJob.status === 'running' ? tt('job.statusRunning') : tt('job.statusQueued')),
                h('span', { className: 'dh-job-preview', title: activeJob.messagePreview }, activeJob.messagePreview),
                h(IconButton, {
                  label: EN['job.cancel'],
                  className: 'dh-icon-btn-danger',
                  onClick: () => void cancelJob(activeJob.id),
                }, h(IconClose, { size: 16 })))
            : null,
          sendError ? h('div', { className: 'dh-inline-error', role: 'alert' }, sendError) : null,
          readOnly ? h('div', { className: 'dh-composer-note', role: 'status' }, tt('chat.cronReadOnly')) : null,
          h('div', { className: 'dh-composer' },
            h('textarea', {
              className: 'dh-composer-input',
              rows: 2,
              value: text,
              placeholder: readOnly
                ? tt('chat.cronReadOnlyPlaceholder')
                : active ? tt('job.statusRunning') : tt('composer.placeholder'),
              disabled: sendBusy || active || readOnly,
              onChange: (event) => setText(event.target.value),
              onKeyDown: (event) => {
                if (isSubmitEnter(event)) {
                  event.preventDefault()
                  void send()
                }
              },
            }),
            h('div', { className: 'dh-composer-row' },
              h('div', { className: 'dh-composer-tools' }),
              h('div', { className: 'dh-composer-trailing' },
                h(IconButton, {
                  label: sendBusy ? EN['composer.sending'] : EN['composer.send'],
                  className: 'dh-icon-btn-primary dh-composer-send',
                  disabled: sendBusy || active || !text.trim() || readOnly,
                  onClick: () => void send(),
                }, h(IconSend, { size: 16 })))))))
    }

    const CSS = `
.dh-root{position:relative;display:flex;flex-direction:column;container-type:inline-size;min-width:0;width:100%;height:100%;max-width:100vw;max-height:100dvh;overflow:hidden;box-sizing:border-box;background:var(--dsw-alias-bg-base,#fafafa);color:var(--dsw-alias-label-primary,#1a1a1a);font-size:14px;line-height:1.5;font-family:var(--dsw-font-family,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif);-webkit-font-smoothing:antialiased}
.dh-root *{box-sizing:border-box}
.dh-page{flex:1;width:100%;height:100%;min-height:0;margin:0;padding:0;display:flex;flex-direction:column;gap:0;overflow:hidden}
.dh-header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:nowrap;flex:none;min-height:52px;padding:max(8px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) 8px max(16px,env(safe-area-inset-left));border-bottom:1px solid var(--dsw-alias-border-l1,#e6e6e6);background:var(--dsw-alias-bg-base,#fafafa);box-sizing:border-box}
.dh-brand{display:flex;align-items:center;gap:10px;min-width:0}
.dh-logo{width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;flex:none;background:var(--dsw-alias-bg-layer-2,#f0f1f3);border:1px solid var(--dsw-alias-border-l1,#e6e6e6);color:var(--dsw-alias-brand-primary,#4d6bfe)}
.dh-title-wrap{display:flex;flex-direction:row;align-items:baseline;gap:8px;min-width:0;overflow:hidden}
.dh-title{font-size:16px;font-weight:600;letter-spacing:-.01em;line-height:24px;margin:0;white-space:nowrap}
.dh-sub{font-size:11.5px;line-height:16px;color:var(--dsw-alias-label-secondary,#6b6b6b);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:280px;min-width:0}
.dh-head-actions{display:flex;align-items:center;gap:8px;flex-wrap:nowrap;flex:none}
.dh-tabs{display:inline-flex;gap:2px;padding:4px;border-radius:10px;background:var(--dsw-alias-bg-layer-2,#f0f1f3)}
.dh-tab{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#6b6b6b);padding:0;border-radius:7px;cursor:pointer;white-space:nowrap}
.dh-tab:hover{color:var(--dsw-alias-label-primary,#1a1a1a)}
.dh-tab[data-active="true"]{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1a1a1a);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.08)}
.dh-icon-btn{width:30px;height:30px;flex:none;display:inline-flex;align-items:center;justify-content:center;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#666);cursor:pointer;transition:background .15s ease,color .15s ease}
.dh-icon-btn svg{display:block;flex:none}
.dh-icon-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2,#f0f1f3);color:var(--dsw-alias-label-primary,#1a1a1a)}
.dh-icon-btn:active:not(:disabled){background:var(--dsw-alias-bg-layer-3,#e8e9ec)}
.dh-icon-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}
.dh-icon-btn:disabled{opacity:.5;cursor:default}
.dh-icon-btn-primary{background:var(--dsw-alias-button-info-fill,#4d6bfe);color:var(--dsw-alias-label-on-color,#fff)}
.dh-icon-btn-primary:hover:not(:disabled){background:var(--dsw-alias-button-info-hover,#4d6bfe);color:var(--dsw-alias-label-on-color,#fff)}
.dh-icon-btn-danger{color:var(--dsw-alias-state-error-primary,#e5484d)}
.dh-icon-btn-danger:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 10%,transparent);color:var(--dsw-alias-state-error-primary,#e5484d)}
.dh-icon-btn-framed{width:34px;height:34px;border:1px solid var(--dsw-alias-border-l1,#e2e2e2);background:var(--dsw-alias-bg-layer-1,#fff)}
.dh-icon-btn-framed:hover:not(:disabled){border-color:var(--dsw-alias-border-l2,#d0d0d0)}
.dh-tab.dh-tab-icon{width:32px;height:28px}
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
.dh-list-page{display:flex;flex-direction:column;gap:12px;min-height:0;flex:1;padding:16px max(16px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
.dh-stats-page{overflow:hidden}
.dh-stats-scroll{gap:12px}
.dh-stats-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
.dh-stats-card{gap:10px}
.dh-stat-list{display:flex;flex-direction:column;gap:10px;min-width:0}
.dh-stat-row{display:flex;flex-direction:column;gap:4px;min-width:0}
.dh-stat-row-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-width:0}
.dh-stat-row-title{font-size:12px;color:var(--dsw-alias-label-secondary,#6b6b6b);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.dh-stat-row-value{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary,#1a1a1a);font-variant-numeric:tabular-nums;flex:none}
.dh-stat-track{height:6px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,#f0f1f3);overflow:hidden}
.dh-stat-bar{display:block;height:100%;border-radius:999px;background:var(--dsw-alias-brand-primary,#4d6bfe)}
.dh-stat-row-meta{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a)}
.dh-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.dh-searchwrap{position:relative;flex:1;min-width:220px;max-width:420px}
.dh-search-icon{position:absolute;left:11px;top:50%;transform:translateY(-50%);display:flex;color:var(--dsw-alias-label-tertiary,#999);pointer-events:none}
.dh-search{width:100%;height:34px;border:1px solid var(--dsw-alias-border-l1,#e2e2e2);border-radius:9px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1a1a1a);font:inherit;font-size:12.5px;padding:0 10px 0 33px;outline:0}
.dh-search:focus,.dh-input:focus,.dh-select:focus{border-color:var(--dsw-alias-brand-primary,#4d6bfe);box-shadow:0 0 0 2px rgba(77,107,254,.12)}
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
.dh-empty-title{font-size:15px;font-weight:600;color:var(--dsw-alias-label-primary,#1a1a1a)}
.dh-suggestions{display:flex;flex-direction:column;gap:6px;margin-top:16px;width:min(420px,100%);text-align:left}
.dh-suggest-title{font-size:11px;color:var(--dsw-alias-label-tertiary,#999);padding:0 2px 2px}
.dh-suggestion{text-align:left;font:inherit;font-size:12.5px;color:var(--dsw-alias-label-secondary,#555);background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:10px;padding:8px 12px;cursor:pointer;transition:border-color .15s ease,color .15s ease}
.dh-suggestion:hover{border-color:var(--dsw-alias-brand-primary,#4d6bfe);color:var(--dsw-alias-label-primary,#1a1a1a)}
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
.dh-modal{width:min(580px,100%);max-width:100vw;max-height:90vh;max-height:90dvh;overflow:auto;overscroll-behavior:contain;background:var(--dsw-alias-bg-base,#fafafa);border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:11px;box-shadow:0 16px 48px rgba(0,0,0,.22)}
.dh-modal-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
.dh-modal-head h3{margin:0;font-size:16px;font-weight:650}
.dh-modal-actions{display:flex;justify-content:flex-end;gap:8px}
.dh-input{width:100%;height:34px;border:1px solid var(--dsw-alias-border-l1,#e2e2e2);border-radius:9px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1a1a1a);font:inherit;font-size:12.5px;padding:0 10px;outline:0;min-width:0}
.dh-field{display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--dsw-alias-label-secondary,#666)}
.dh-detail{display:flex;flex-direction:column;gap:0;min-height:0;flex:1}
.dh-chat-layout{display:flex;flex:1;min-height:0;min-width:0;position:relative;overflow:hidden;background:var(--dsw-alias-bg-layer-1,#fff);border:0;border-radius:0}
.dh-rail{width:286px;flex:none;display:flex;flex-direction:column;min-height:0;max-width:100vw;background:var(--dsw-alias-bg-layer-2,#f7f8fa);border-right:1px solid var(--dsw-alias-border-l1,#e6e6e6);padding-bottom:env(safe-area-inset-bottom,0px);padding-left:env(safe-area-inset-left,0px)}
.dh-rail-top{display:flex;align-items:center;gap:8px;padding:12px 12px 8px}
.dh-rail-searchwrap{position:relative;display:flex;align-items:center;flex:1;min-width:0}
.dh-rail-search-icon{position:absolute;left:10px;top:50%;transform:translateY(-50%);display:flex;color:var(--dsw-alias-label-tertiary,#999);pointer-events:none}
.dh-rail-search{width:100%;height:34px;border:1px solid var(--dsw-alias-border-l1,#e2e2e2);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1a1a1a);font:inherit;font-size:12.5px;padding:0 10px 0 32px;outline:0}
.dh-rail-search:focus{border-color:var(--dsw-alias-brand-primary,#4d6bfe);box-shadow:0 0 0 2px rgba(77,107,254,.12)}
.dh-rail-list{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:4px;padding:2px 8px 10px}
.dh-rail-item-wrap{position:relative;width:100%;min-width:0}
.dh-rail-item{position:relative;display:flex;flex-direction:column;gap:5px;width:100%;text-align:left;font:inherit;color:inherit;background:transparent;border:1px solid transparent;border-radius:12px;padding:10px 12px 10px 16px;cursor:pointer;min-width:0;transition:background .15s ease,border-color .15s ease}
.dh-rail-item::before{content:'';position:absolute;left:5px;top:12px;bottom:12px;width:3px;border-radius:999px;background:var(--dsw-alias-border-l2,#d0d0d0)}
.dh-rail-item[data-status="running"]::before{background:var(--dsw-alias-brand-primary,#4d6bfe)}
.dh-rail-item[data-status="open"]::before{background:var(--dsw-alias-state-warn-primary,#d97706)}
.dh-rail-item[data-status="ended"]::before{background:var(--dsw-alias-border-l2,#c9ccd1)}
.dh-rail-item:hover{background:var(--dsw-alias-bg-layer-1,#fff);border-color:var(--dsw-alias-border-l1,#e6e6e6)}
.dh-rail-item[data-active="true"]{background:var(--dsw-alias-bg-layer-1,#fff);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 28%,var(--dsw-alias-border-l1,#e6e6e6));box-shadow:0 1px 3px rgba(0,0,0,.05)}
.dh-rail-item[data-selected="true"]{background:color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 8%,var(--dsw-alias-bg-layer-1,#fff));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 45%,var(--dsw-alias-border-l1,#e6e6e6))}
.dh-rail-item:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:-2px}
.dh-rail-item:disabled{opacity:.5;cursor:default}
.dh-rail-more-btn{display:none;position:absolute;top:4px;right:4px;z-index:2}
.dh-rail-new-btn{width:34px;height:34px;flex:none;border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-brand-primary,#4d6bfe)}
.dh-rail-select-btn{width:34px;height:34px;flex:none;border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-secondary,#666)}
.dh-rail-select-btn[data-active="true"]{background:var(--dsw-alias-bg-layer-2,#f0f1f3);color:var(--dsw-alias-label-primary,#1a1a1a);border-color:var(--dsw-alias-border-l2,#d0d0d0)}
.dh-rail-selectbar{display:flex;flex-direction:column;gap:6px;padding:0 12px 8px}
.dh-rail-selectbar-top{display:flex;align-items:center;gap:8px;min-width:0}
.dh-rail-selectall{display:inline-flex;align-items:center;gap:6px;flex:none;height:28px;padding:0 6px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#666);font:inherit;font-size:11.5px;cursor:pointer;white-space:nowrap}
.dh-rail-selectall:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-1,#fff))}
.dh-rail-selectall:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:-2px}
.dh-rail-selectcount{flex:1;min-width:0;text-align:right;font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dh-rail-delete-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;width:100%;height:32px;padding:0 10px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 35%,var(--dsw-alias-border-l1,#e6e6e6));border-radius:9px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-state-error-primary,#e5484d);font:inherit;font-size:11.5px;cursor:pointer;white-space:nowrap}
.dh-rail-delete-btn:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 8%,var(--dsw-alias-bg-layer-1,#fff))}
.dh-rail-delete-btn:focus-visible{outline:2px solid var(--dsw-alias-state-error-primary,#e5484d);outline-offset:-2px}
.dh-rail-delete-btn:disabled{opacity:.45;cursor:default}
.dh-rail-check{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;flex:none;border:1.5px solid var(--dsw-alias-border-l2,#c9ccd1);border-radius:4px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-on-color,#fff)}
.dh-rail-check[data-checked="true"]{border-color:var(--dsw-alias-brand-primary,#4d6bfe);background:var(--dsw-alias-brand-primary,#4d6bfe)}
.dh-rail-item-top{display:flex;align-items:center;gap:6px;min-width:0;width:100%}
.dh-rail-title{font-size:13px;font-weight:600;line-height:1.35;color:var(--dsw-alias-label-primary,#1a1a1a);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}
.dh-rail-pin{display:inline-flex;color:var(--dsw-alias-brand-primary,#4d6bfe);flex:none}
.dh-rail-time{font-size:10.5px;color:var(--dsw-alias-label-tertiary,#9a9a9a);flex:none;font-variant-numeric:tabular-nums}
.dh-rail-meta{display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap}
.dh-rail-preview-text{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;line-height:1.45;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);overflow-wrap:anywhere}
.dh-rail-status{display:inline-flex;align-items:center;gap:4px;flex:none;padding:1px 7px;border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:999px;background:var(--dsw-alias-bg-layer-1,#fff);font-size:10px;line-height:1.55;color:var(--dsw-alias-label-secondary,#6b6b6b)}
.dh-rail-status-dot{width:5px;height:5px;border-radius:50%;background:currentColor;flex:none}
.dh-rail-status[data-tone="brand"]{color:var(--dsw-alias-brand-primary,#4d6bfe);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 30%,transparent)}
.dh-rail-status[data-tone="warn"]{color:var(--dsw-alias-state-warn-primary,#d97706);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#d97706) 30%,transparent)}
.dh-rail-status[data-tone="muted"]{color:var(--dsw-alias-label-tertiary,#8a8a8a)}
.dh-rail-source{margin-right:0;font-size:10.5px;color:var(--dsw-alias-label-tertiary,#9a9a9a);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.dh-rail-run{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-brand-primary,#4d6bfe);flex:none;animation:dh-pulse 1.4s ease-in-out infinite}
.dh-rail-empty{padding:18px 10px;text-align:center;font-size:12px;color:var(--dsw-alias-label-tertiary,#999)}
.dh-rail-foot{display:flex;flex-direction:column;gap:2px;padding:8px;border-top:1px solid var(--dsw-alias-border-l1,#e6e6e6)}
.dh-rail-foot-row{display:flex;align-items:center;gap:4px}
.dh-rail-foot-label{font-size:11.5px;color:var(--dsw-alias-label-secondary,#666);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dh-rail-gateway{display:flex;align-items:center;gap:6px;padding:6px 8px;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a)}
.dh-context-menu{position:fixed;z-index:1000;min-width:176px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);max-height:calc(100dvh - 16px);overflow:auto;overscroll-behavior:contain;padding:4px;border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#fff);box-shadow:var(--dsw-elevation-prominent,0 6px 20px rgba(0,0,0,.18));display:flex;flex-direction:column;gap:2px}
.dh-context-item{border:0;background:transparent;color:var(--dsw-alias-label-primary,#1a1a1a);font:inherit;font-size:12px;text-align:left;padding:7px 10px;border-radius:7px;cursor:pointer;white-space:nowrap}
.dh-context-item:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2,#f0f1f3))}
.dh-context-item:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:-2px}
.dh-context-danger{color:var(--dsw-alias-state-error-primary,#e5484d)}
.dh-rail-toggle{display:none}
.dh-rail-backdrop{display:none}
.dh-chat-main{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column}
.dh-chat{display:flex;flex-direction:column;gap:0;min-height:0;flex:1;padding:0 0 max(14px,env(safe-area-inset-bottom));background:var(--dsw-alias-bg-base,#fafafa)}
.dh-chat-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:transparent;border:0;border-bottom:1px solid var(--dsw-alias-border-l1,#ececec);border-radius:0;padding:12px 16px 10px;flex:none}
.dh-chat-title-wrap{display:flex;flex-direction:column;gap:2px;min-width:0}
.dh-chat-title-row{display:flex;align-items:center;gap:8px;min-width:0}
.dh-chat-title{font-size:15px;font-weight:650;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.dh-chat-actions{display:flex;align-items:center;gap:4px;flex:none}
.dh-chat-sub{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);overflow-wrap:anywhere}
.dh-detail-head{display:flex;flex-direction:column;gap:9px;background:var(--dsw-alias-bg-layer-1,#fff);border:0;border-bottom:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:0;padding:13px 16px;flex:none}
.dh-detail-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.dh-detail-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.dh-detail-title-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.dh-detail-title{margin:0;font-size:19px;font-weight:650;line-height:1.35;letter-spacing:-.01em;overflow-wrap:anywhere;min-width:0}
.dh-detail-badges{display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap}
.dh-rename-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:220px;flex:1}
.dh-meta{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);font-variant-numeric:tabular-nums}
.dh-meta span{display:inline-flex;align-items:center;gap:4px;min-width:0;overflow-wrap:anywhere}
.dh-meta b{color:var(--dsw-alias-label-secondary,#6b6b6b);font-weight:600}
.dh-meta code{font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:10.5px;color:var(--dsw-alias-label-secondary,#6b6b6b);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:280px;min-width:0}
.dh-transcript{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:12px 16px 8px}
.dh-chat-transcript{width:100%;margin:0;padding:14px 16px 12px;gap:0}
.dh-chat-column{width:100%;max-width:880px;margin:0 auto;display:flex;flex-direction:column;gap:14px;min-height:0}
.dh-load-more{align-self:center}
.dh-msg{border-radius:0;padding:0;display:flex;flex-direction:column;gap:5px;min-width:0;background:transparent;border:0}
.dh-msg-user{align-self:flex-end;max-width:84%;background:color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 9%,var(--dsw-alias-bg-layer-1,#fff));border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 18%,transparent);border-radius:16px 16px 5px 16px;padding:9px 13px 10px}
.dh-msg-assistant{align-self:stretch;padding:2px 0 4px}
.dh-msg-pending{opacity:.92}
.dh-msg-streaming{padding-bottom:6px}
.dh-msg-ghost{opacity:.96}
.dh-msg-queued{border-style:dashed;opacity:.86}
.dh-stream-cancel{margin-left:auto;width:26px;height:26px}
.dh-stream-cursor{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-brand-primary,#4d6bfe);animation:dh-blink 1s steps(2) infinite}
.dh-toolchip-row{display:flex;flex-wrap:wrap;gap:5px}
.dh-toolchip{font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:10.5px;padding:2px 7px;border-radius:99px;background:var(--dsw-alias-bg-layer-2,#f2f3f5);color:var(--dsw-alias-label-secondary,#666);border:1px solid var(--dsw-alias-border-l1,#e6e6e6)}
.dh-toolchip[data-done="false"]{color:var(--dsw-alias-brand-primary,#4d6bfe);border-color:rgba(77,107,254,.35);background:rgba(77,107,254,.07)}
.dh-typing{display:inline-flex;align-items:center;gap:4px;padding:2px 0}
.dh-typing span{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-tertiary,#999);animation:dh-bounce 1.2s ease-in-out infinite}
.dh-typing span:nth-child(2){animation-delay:.18s}
.dh-typing span:nth-child(3){animation-delay:.36s}
@keyframes dh-blink{0%,49%{opacity:1}50%,100%{opacity:0}}
@keyframes dh-bounce{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}
@keyframes dh-pulse{0%,100%{opacity:.35;transform:scale(.9)}50%{opacity:1;transform:scale(1.15)}}
.dh-msg[data-kind="internal_notification"]{align-self:stretch;max-width:none;background:var(--dsw-alias-bg-layer-2,#f3f4f6);border:1px dashed var(--dsw-alias-border-l1,#dcdcdc);border-radius:12px;padding:8px 12px}
.dh-msg-head{display:flex;align-items:center;gap:7px;font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);min-height:22px}
.dh-avatar{display:inline-flex;width:22px;height:22px;align-items:center;justify-content:center;border-radius:7px;background:var(--dsw-alias-bg-layer-2,#f0f1f3);color:var(--dsw-alias-brand-primary,#4d6bfe);flex:none}
.dh-msg-copy{margin-left:auto;width:28px;height:28px;border-radius:6px;opacity:.5;transition:opacity .15s ease}
.dh-msg:hover .dh-msg-copy,.dh-msg-copy:focus-visible{opacity:1}
.dh-msg-time{font-size:10.5px;font-variant-numeric:tabular-nums}
.dh-role{font-weight:650;color:var(--dsw-alias-label-secondary,#6b6b6b)}
.dh-kind{font-size:10px;border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:99px;padding:0 6px;color:var(--dsw-alias-label-tertiary,#8a8a8a)}
.dh-md{display:flex;flex-direction:column;gap:9px;font-size:13.5px;line-height:1.7;overflow-wrap:anywhere;min-width:0}
.dh-md>p,.dh-md>ol,.dh-md>ul,.dh-md>blockquote{margin:0}
.dh-md strong{font-weight:650}
.dh-md a{color:var(--dsw-alias-brand-primary,#4d6bfe);text-decoration:underline;text-underline-offset:2px}
.dh-md-code{font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:12px;background:var(--dsw-alias-bg-layer-2,#f1f2f4);border-radius:5px;padding:1px 5px}
.dh-md-codeblock{border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:10px;overflow:hidden;background:var(--dsw-alias-bg-layer-2,#f7f8fa);max-width:100%;min-width:0}
.dh-md-codebar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 9px;border-bottom:1px solid var(--dsw-alias-border-l1,#e6e6e6);font-size:10.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a)}
.dh-md-lang{font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Menlo,monospace);text-transform:lowercase}
.dh-md-copy{width:26px;height:26px;border-radius:6px}
.dh-md-pre{margin:0;padding:10px 12px;overflow:auto;overscroll-behavior:contain;max-width:100%;max-height:420px;font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:12px;line-height:1.6;color:var(--dsw-alias-label-primary,#1a1a1a);white-space:pre}
.dh-md-pre code{font-family:inherit;background:transparent;padding:0}
.dh-md-heading{font-weight:650;line-height:1.35}
.dh-md-heading[data-level="1"]{font-size:16px}
.dh-md-heading[data-level="2"]{font-size:15px}
.dh-md-heading[data-level="3"],.dh-md-heading[data-level="4"],.dh-md-heading[data-level="5"],.dh-md-heading[data-level="6"]{font-size:14px}
.dh-md-hr{border:0;border-top:1px solid var(--dsw-alias-border-l1,#e6e6e6);margin:2px 0}
.dh-md-quote{margin:0;padding:2px 0 2px 11px;border-left:3px solid var(--dsw-alias-border-l1,#dfdfdf);color:var(--dsw-alias-label-secondary,#6b6b6b)}
.dh-md-list{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:3px}
.dh-md-tablewrap{overflow-x:auto;overscroll-behavior:contain;max-width:100%;border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:8px}
.dh-md-table{border-collapse:collapse;width:100%;font-size:12.5px}
.dh-md-table th,.dh-md-table td{padding:6px 9px;text-align:left;border-bottom:1px solid var(--dsw-alias-border-l1,#ececec);vertical-align:top}
.dh-md-table th{font-weight:600;background:var(--dsw-alias-bg-layer-2,#f7f8fa)}
.dh-md-table tr:last-child td{border-bottom:0}
.dh-text{font-size:13.5px;line-height:1.7;overflow-wrap:anywhere}
.dh-toolcalls{font-size:11px;color:var(--dsw-alias-label-secondary,#666);background:var(--dsw-alias-bg-layer-2,#f2f3f5);border-radius:7px;padding:3px 8px;align-self:flex-start;overflow-wrap:anywhere}
.dh-reasoning{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);margin-top:2px}
.dh-reasoning summary{cursor:pointer;user-select:none}
.dh-reasoning pre{margin:6px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;max-height:260px;overflow:auto;font-family:inherit;font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary,#666)}
.dh-tool{border:1px dashed var(--dsw-alias-border-l1,#dcdcdc);background:var(--dsw-alias-bg-layer-2,#f7f7f8);font-size:12px;border-radius:11px;padding:8px 11px}
.dh-tool-summary{display:flex;align-items:center;gap:7px;cursor:pointer;color:var(--dsw-alias-label-secondary,#666);min-width:0}
.dh-tool-name{font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:11px;color:var(--dsw-alias-label-primary,#1a1a1a);min-width:0;overflow-wrap:anywhere}
.dh-tool-text{margin:6px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;max-height:340px;overflow:auto;font-family:inherit;font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary,#666)}
.dh-composer-wrap{display:flex;flex-direction:column;gap:7px;flex:none;position:relative}
.dh-composer-note{font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary,#6b6b6b);background:var(--dsw-alias-bg-layer-2,#f2f3f5);border-radius:8px;padding:7px 9px}
.dh-chat .dh-composer-wrap{width:100%;max-width:944px;margin:0 auto;padding:4px 16px 0}
.dh-chat[data-phase="hero"] .dh-composer-wrap{flex:1;max-width:944px;padding:16px 16px 32px;justify-content:center;gap:12px}
.dh-chat[data-phase="hero"] .dh-chat-sub{display:none}
.dh-detail .dh-composer-wrap{padding:4px 16px max(12px,env(safe-area-inset-bottom))}
.dh-chat-home-head{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;min-width:0}
.dh-home-headline{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;font-size:26px;line-height:32px;font-weight:500;color:var(--dsw-alias-label-primary,#1a1a1a)}
.dh-home-mark{display:inline-flex;color:var(--dsw-alias-label-primary,#1a1a1a)}
.dh-home-title{font-weight:500}
.dh-home-sub{max-width:540px;margin:0 auto;text-align:center;font-size:12.5px;line-height:1.55;color:var(--dsw-alias-label-secondary,#6b6b6b)}
.dh-home-suggestions{display:flex;flex-direction:column;gap:6px;align-items:center;margin-top:2px;min-width:0}
.dh-home-suggestions .dh-suggestions{display:flex;flex-direction:row;flex-wrap:wrap;justify-content:center;gap:6px;width:100%;max-width:760px;margin-top:0;text-align:center}
.dh-home-suggestions .dh-suggestion{border-radius:999px;padding:6px 11px;font-size:12px}
.dh-scroll-bottom{position:absolute;right:6px;bottom:calc(100% + 8px);z-index:2;width:32px;height:32px;border:1px solid var(--dsw-alias-border-l1,#e2e2e2);border-radius:99px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-secondary,#666);box-shadow:0 4px 14px rgba(0,0,0,.08)}
.dh-scroll-bottom:hover{border-color:var(--dsw-alias-brand-primary,#4d6bfe);color:var(--dsw-alias-label-primary,#1a1a1a)}
.dh-job-banner{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:10px;padding:7px 10px;font-size:12px}
.dh-composer{display:flex;flex-direction:column;gap:12px;background:var(--dsw-specific-input-major,#fff);border:0;border-radius:var(--dsw-radius-panel,16px);box-shadow:var(--dsw-elevation-soft,0 2px 10px rgba(0,0,0,.08));padding:8px 0 0;transition:box-shadow .15s ease}
.dh-composer:focus-within{box-shadow:var(--dsw-elevation-prominent,0 4px 16px rgba(0,0,0,.14))}
.dh-composer-workspace{display:flex;align-items:center;gap:8px;min-width:0;height:32px;padding:0 6px;color:var(--dsw-alias-label-secondary,#6b6b6b)}
.dh-composer-workspace-icon{display:inline-flex;flex:none;color:currentColor}
.dh-cwd-input{flex:1;min-width:0;height:32px;padding:0;border:0;background:transparent;color:currentColor;font:inherit;font-size:13px;outline:0}
.dh-cwd-input::placeholder{color:var(--dsw-alias-label-caption,#9aa0a6)}
.dh-composer-input{width:100%;min-height:36px;max-height:200px;resize:none;border:0;background:transparent;color:var(--dsw-alias-label-primary,#1a1a1a);font:inherit;font-size:14px;line-height:1.6;padding:4px 8px 0 14px;outline:0;box-shadow:none}
.dh-composer-input::placeholder{color:var(--dsw-alias-label-caption,#9aa0a6)}
.dh-composer-input:focus{border:0;box-shadow:none}
.dh-chat[data-phase="hero"] .dh-composer-input{min-height:52px}
.dh-composer-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-width:0;padding:4px 8px 8px}
.dh-composer-tools,.dh-composer-trailing{display:flex;align-items:center;gap:8px;min-width:0}
.dh-composer-trailing{margin-left:auto;flex:none}
.dh-composer .dh-icon-btn{width:32px;height:32px;border-radius:999px;flex:none}
.dh-composer-add{background:var(--dsw-specific-selector,#f0f1f3);color:var(--dsw-alias-label-primary,#1a1a1a)}
.dh-composer-add:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid,#e8e9ec);color:var(--dsw-alias-label-primary,#1a1a1a)}
@container (max-width:900px){.dh-rail{display:none}.dh-chat-layout[data-rail="open"] .dh-rail{display:flex;position:absolute;inset:0 auto 0 0;width:min(310px,88%);max-width:100vw;max-height:100dvh;overflow:hidden;z-index:5;box-shadow:0 12px 40px rgba(0,0,0,.18)}.dh-chat-layout[data-rail="open"] .dh-rail-backdrop{display:block;position:absolute;inset:0;z-index:4;border:0;background:rgba(0,0,0,.22);cursor:pointer}.dh-rail-toggle{display:inline-flex}.dh-chat{padding:0 0 max(10px,env(safe-area-inset-bottom))}.dh-msg-user{max-width:92%}.dh-stats-grid{grid-template-columns:1fr}}
@container (max-width:1040px){.dh-overview{grid-template-columns:repeat(2,minmax(0,1fr))}}
@container (max-width:700px){.dh-header{flex-wrap:wrap;padding:8px max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left));gap:8px}.dh-title{font-size:15px}.dh-sub{display:none}.dh-head-actions{gap:6px;flex-wrap:wrap;max-width:100%}.dh-head-actions>.dh-muted{display:none}.dh-list-page{padding:12px max(12px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}.dh-chat-head{padding:10px max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left))}.dh-chat-transcript{padding:10px max(12px,env(safe-area-inset-right)) 10px max(12px,env(safe-area-inset-left));gap:0}.dh-chat .dh-composer-wrap{padding:4px max(12px,env(safe-area-inset-right)) 0 max(12px,env(safe-area-inset-left))}.dh-chat[data-phase="hero"] .dh-composer-wrap{padding:12px max(12px,env(safe-area-inset-right)) 24px max(12px,env(safe-area-inset-left))}.dh-home-headline{font-size:22px;line-height:28px}.dh-detail-head{padding:11px max(12px,env(safe-area-inset-right)) 11px max(12px,env(safe-area-inset-left))}.dh-transcript{padding:10px max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left))}.dh-detail .dh-composer-wrap{padding:4px max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}.dh-overview{grid-template-columns:1fr;gap:10px}.dh-card{padding:12px 14px}.dh-empty{padding:24px 12px}.dh-msg-head{flex-wrap:wrap}.dh-rename-row{min-width:0}.dh-md-table{width:max-content;min-width:100%;table-layout:auto}.dh-md-table th,.dh-md-table td{padding:4px 6px;font-size:11.5px}.dh-tool-summary{flex-wrap:wrap}.dh-tool-text,.dh-reasoning pre{white-space:pre;overflow-x:auto;overflow-wrap:normal;max-width:100%}.dh-modal-backdrop{padding:0;align-items:flex-end}.dh-modal{width:100%;max-height:92vh;max-height:92dvh;border-radius:16px 16px 0 0}.dh-toolbar-count{margin-left:0}}
@media (max-width:1024px), (pointer:coarse){
.dh-icon-btn{width:40px;height:40px}
.dh-icon-btn-framed{width:40px;height:40px}
.dh-tabs{padding:0}
.dh-tab.dh-tab-icon{width:40px;height:40px}
.dh-composer .dh-icon-btn{width:42px;height:42px}
.dh-rail-new-btn,.dh-rail-select-btn{width:40px;height:40px}
.dh-rail-selectall,.dh-rail-delete-btn{height:40px}
.dh-msg-copy,.dh-md-copy,.dh-stream-cancel{width:40px;height:40px}
.dh-scroll-bottom,.dh-load-more{width:40px;height:40px}
.dh-context-menu{min-width:min(200px,calc(100vw - 32px));max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow:auto}
.dh-context-item{min-height:40px;padding:10px 12px;font-size:13px}
.dh-suggestion{min-height:40px;padding:10px 12px}
.dh-rail-more-btn{display:inline-flex;width:40px;height:40px}
.dh-rail-item{min-height:48px;padding:10px 44px 10px 16px}
.dh-rail[data-selecting="true"] .dh-rail-item{padding-right:12px}
.dh-tool-summary,.dh-reasoning summary{min-height:40px}
.dh-msg-copy{opacity:.85}
.dh-rail-search,.dh-input,.dh-select{height:40px}
.dh-composer-input{min-height:44px;font-size:16px}
.dh-input,.dh-cwd-input,.dh-rail-search,.dh-search,.dh-select{font-size:16px}
.dh-header{padding-top:max(5px,env(safe-area-inset-top));padding-bottom:5px}
}
@media (prefers-reduced-motion: reduce){.dh-stream-cursor,.dh-typing span,.dh-rail-run{animation:none}}
`

    const STYLE_ID = 'dsh-hermes-agent-styles'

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
      const [openId, setOpenId] = useState(null)
      const [mode, setMode] = useState('chat')
      const [chatSessionId, setChatSessionId] = useState(() => {
        try {
          const stored = window.localStorage.getItem(CHAT_STORAGE_KEY)
          if (stored) return stored
        } catch {
          /* localStorage may be unavailable */
        }
        return lastChatSessionId
      })
      const [chatJobId, setChatJobId] = useState(null)
      const [chatPendingText, setChatPendingText] = useState(null)
      const [chatPendingOrigin, setChatPendingOrigin] = useState(null)
      const [chatGhost, setChatGhost] = useState(null)
      const [chatFollowups, setChatFollowups] = useState([])
      const [chatDispatching, setChatDispatching] = useState(false)
      const [chatCwd, setChatCwd] = useState('')
      const [railOpen, setRailOpen] = useState(false)
      const [jobNotice, setJobNotice] = useState(null)
      const [gatewayBusy, setGatewayBusy] = useState(false)
      const [gatewayError, setGatewayError] = useState(null)
      const [cancellingIds, setCancellingIds] = useState({})
      const [sessionRefresh, setSessionRefresh] = useState(0)
      const rootRef = useRef(null)
      const sessionValidatedRef = useRef(false)
      const followupSeqRef = useRef(0)

      const hasActiveJobs = (data.jobs || []).some((job) => job.status === 'queued' || job.status === 'running')
      const gatewayTransitional = ['starting', 'stopping'].includes(data.gateway?.state)
      const pollInterval = hasActiveJobs || gatewayTransitional ? 1000 : 8000
      const chatBusy = (data.jobs || []).some((job) => (
        job.kind === 'chat' && (job.status === 'queued' || job.status === 'running')
      ))

      useEffect(() => {
        void source.load()
      }, [source])

      useEffect(() => {
        if (status !== 'ready' || sessionValidatedRef.current) return
        sessionValidatedRef.current = true
        if (!chatSessionId) return
        const list = data.sessions || []
        if (list.some((session) => session.id === chatSessionId)) return
        const total = data.listInfo?.total ?? list.length
        if (total <= list.length) setChatSessionId(null)
      }, [status, data.sessions, data.listInfo, chatSessionId])

      useEffect(() => {
        lastChatSessionId = chatSessionId
        try {
          if (chatSessionId) window.localStorage.setItem(CHAT_STORAGE_KEY, chatSessionId)
          else window.localStorage.removeItem(CHAT_STORAGE_KEY)
        } catch {
          /* localStorage may be unavailable */
        }
      }, [chatSessionId])

      useEffect(() => {
        if (!chatGhost) return
        if (chatSessionId && chatGhost.sessionId !== chatSessionId) {
          setChatGhost(null)
          return
        }
        const timer = setTimeout(() => setChatGhost(null), 12000)
        return () => clearTimeout(timer)
      }, [chatGhost, chatSessionId])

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
        const terminal = job.status === 'succeeded' || job.status === 'failed' || job.status === 'cancelled'
        if (!terminal) return
        const viewing = chatPendingOrigin === null ? chatSessionId === null : chatPendingOrigin === chatSessionId
        const targetSessionId = job.resultSessionId || job.sessionId || chatPendingOrigin || null
        if (job.status === 'succeeded') {
          setChatJobId(null)
          setChatCwd('')
          setChatPendingText(null)
          if (job.resultSessionId) {
            if (viewing) {
              setChatGhost({
                sessionId: job.resultSessionId,
                userText: chatPendingText || job.messagePreview || '',
                text: job.output || job.partialText || '',
                at: job.endedAt || Date.now(),
              })
              setChatSessionId(job.resultSessionId)
            }
            setJobNotice(null)
          } else {
            setJobNotice(tt('job.unknownSession'))
          }
          setChatPendingOrigin(null)
          if (job.resultSessionId) {
            setChatFollowups((previous) => previous.map((entry) => (
              entry.origin === null ? { ...entry, origin: job.resultSessionId } : entry
            )))
          }
        } else if (job.status === 'failed') {
          setChatJobId(null)
          setChatPendingText(null)
          setChatPendingOrigin(null)
          setChatGhost(null)
          setJobNotice(viewing ? tt('job.failedDetail', { message: job.error || 'unknown' }) : null)
        } else if (job.status === 'cancelled') {
          setChatJobId(null)
          setChatPendingText(null)
          setChatPendingOrigin(null)
          setChatGhost(null)
          setJobNotice(viewing ? tt('job.cancelledDetail') : null)
        }

        const next = chatFollowups[0]
        if (!next) return
        const nextTarget = next.origin || targetSessionId
        if (!nextTarget) {
          setChatFollowups([])
          setJobNotice(tt('job.queueAborted'))
          return
        }
        void (async () => {
          setChatDispatching(true)
          try {
            const payload = await postOp({ op: 'send', id: nextTarget, message: next.text })
            setChatFollowups((previous) => previous.filter((entry) => entry.id !== next.id))
            setChatPendingText(next.text)
            setChatPendingOrigin(nextTarget)
            setChatJobId(payload.job.id)
            setChatCwd('')
            setJobNotice(null)
            await source.load()
          } catch (caught) {
            setChatFollowups([])
            setChatPendingText(null)
            setChatPendingOrigin(null)
            setJobNotice(tt('job.failedDetail', { message: caught instanceof Error ? caught.message : String(caught) }))
          } finally {
            setChatDispatching(false)
          }
        })()
      }, [data.jobs, chatJobId, chatPendingOrigin, chatPendingText, chatSessionId, chatFollowups, tt])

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
        if (chatBusy || chatFollowups.length > 0 || chatDispatching) return
        setMode('chat')
        setOpenId(null)
        setChatSessionId(null)
        setChatJobId(null)
        setChatPendingText(null)
        setChatPendingOrigin(null)
        setChatGhost(null)
        setChatFollowups([])
        setChatCwd('')
        setJobNotice(null)
        setRailOpen(false)
      }

      const openSessionInChat = (sessionId) => {
        setMode('chat')
        setOpenId(null)
        setChatSessionId(sessionId)
        setChatCwd('')
        setJobNotice(null)
        setRailOpen(false)
      }

      const sessions = useMemo(() => data.sessions || [], [data.sessions])

      const refresh = () => { void source.load() }
      const reportRailError = (caught) => {
        setJobNotice(tt('job.failedDetail', { message: caught instanceof Error ? caught.message : String(caught) }))
      }
      const resetChatForSession = (sessionId) => {
        if (chatSessionId !== sessionId) return
        setChatSessionId(null)
        setChatJobId(null)
        setChatPendingText(null)
        setChatPendingOrigin(null)
        setChatGhost(null)
        setChatFollowups((previous) => previous.filter((entry) => entry.origin !== sessionId))
      }
      const pinFromRail = async (session) => {
        try {
          await postOp({ op: 'pin', id: session.id, pinned: !session.pinned })
          await source.load()
          setSessionRefresh((value) => value + 1)
        } catch (caught) {
          reportRailError(caught)
        }
      }
      const renameFromRail = async (session) => {
        if (typeof window === 'undefined' || typeof window.prompt !== 'function') return
        const current = session.title || ''
        const answer = window.prompt(tt('session.renamePrompt'), current)
        if (answer === null) return
        const title = String(answer).trim()
        if (!title || title === current.trim()) return
        try {
          await postOp({ op: 'rename', id: session.id, title })
          await source.load()
          setSessionRefresh((value) => value + 1)
        } catch (caught) {
          reportRailError(caught)
        }
      }
      const deleteFromRail = async (session) => {
        if (typeof window !== 'undefined' && typeof window.confirm === 'function'
          && !window.confirm(tt('session.deleteConfirm', { title: sessionTitle(session, tt) }))) return
        try {
          await postOp({ op: 'delete', id: session.id })
          await source.load()
          resetChatForSession(session.id)
          if (openId === session.id) setOpenId(null)
        } catch (caught) {
          reportRailError(caught)
        }
      }
      const deleteManyFromRail = async (ids) => {
        if (!Array.isArray(ids) || ids.length === 0) return false
        if (typeof window !== 'undefined' && typeof window.confirm === 'function'
          && !window.confirm(tt('session.deleteManyConfirm', { count: ids.length }))) return false
        try {
          const result = await postOp({ op: 'deleteMany', ids })
          const deletedEntries = Array.isArray(result.deleted) ? result.deleted : ids
          const deletedIds = deletedEntries
            .map((entry) => (typeof entry === 'string' ? entry : entry?.id))
            .filter((id) => typeof id === 'string' && id)
          const failed = Array.isArray(result.failed) ? result.failed : []
          for (const id of deletedIds) {
            resetChatForSession(id)
            if (openId === id) setOpenId(null)
          }
          await source.load()
          setSessionRefresh((value) => value + 1)
          if (failed.length > 0) {
            setJobNotice(tt('session.deleteManyPartial', { deleted: deletedIds.length, failed: failed.length }))
          }
          return deletedIds.length > 0
        } catch (caught) {
          reportRailError(caught)
          return false
        }
      }
      const archiveFromRail = async (session) => {
        try {
          await postOp({ op: 'archive', id: session.id, archived: !session.archived })
          await source.load()
          setSessionRefresh((value) => value + 1)
        } catch (caught) {
          reportRailError(caught)
        }
      }

      const header = h('div', { className: 'dh-header' },
        h('div', { className: 'dh-brand' },
          h('div', { className: 'dh-logo' }, h(IconHermes, { size: 20 })),
          h('div', { className: 'dh-title-wrap' },
            h('h1', { className: 'dh-title' }, tt('panel.title')),
            h('span', { className: 'dh-sub' }, `${tt('panel.subtitle')}${data.home ? ` · ${data.home}` : ''}`))),
        h('div', { className: 'dh-head-actions' },
          data.generatedAt
            ? h('span', { className: 'dh-muted dh-small' }, tt('panel.updatedAt', { time: formatTime(data.generatedAt) }))
            : null,
          h('div', { className: 'dh-tabs', role: 'tablist' },
            h(IconButton, {
              label: EN['chat.tab'],
              className: 'dh-tab dh-tab-icon',
              role: 'tab',
              'aria-selected': mode === 'chat',
              'data-active': mode === 'chat',
              onClick: () => { setOpenId(null); setMode('chat') },
            }, h(IconMessage, { size: 16 })),
            h(IconButton, {
              label: EN['chat.statsTab'],
              className: 'dh-tab dh-tab-icon',
              role: 'tab',
              'aria-selected': mode === 'stats',
              'data-active': mode === 'stats',
              onClick: () => { setOpenId(null); setMode('stats'); setJobNotice(null) },
            }, h(IconChart, { size: 16 }))),
          h(IconButton, {
            label: EN['panel.refresh'],
            onClick: refresh,
          }, h(IconRefresh, { size: 16 })),
          h(IconButton, {
            label: EN['panel.newChat'],
            className: 'dh-icon-btn-primary',
            disabled: chatBusy || chatFollowups.length > 0 || chatDispatching,
            onClick: startNewChat,
          }, h(IconPlus, { size: 16 }))))

      const databaseError = status === 'ready' && !data.overview && data.error
      const overview = data.overview || {}
      const sources = Array.isArray(overview.sources) ? overview.sources : []
      const models = Array.isArray(overview.models) ? overview.models : []
      const sourceMax = Math.max(1, ...sources.map((source) => Number(source.sessions) || 0))
      const modelMax = Math.max(1, ...models.map((model) => Number(model.total) || 0))
      const statBar = (value, max) => h('div', { className: 'dh-stat-track' },
        h('span', { className: 'dh-stat-bar', style: { width: `${Math.max(0, Math.min(100, ((Number(value) || 0) / max) * 100))}%` } }))
      const statsGrid = h('div', { className: 'dh-stats-grid' },
        h('div', { className: 'dh-card dh-stats-card' },
          h('div', { className: 'dh-card-head' },
            h('span', { className: 'dh-card-title' }, tt('stats.sources')),
            h('span', { className: 'dh-muted' }, String(sources.length))),
          sources.length === 0
            ? h('div', { className: 'dh-muted' }, tt('stats.noSources'))
            : h('div', { className: 'dh-stat-list' },
                sources.map((source) => h('div', { className: 'dh-stat-row', key: source.source },
                  h('div', { className: 'dh-stat-row-head' },
                    h('span', { className: 'dh-stat-row-title' }, source.source || tt('session.sourceUnknown')),
                    h('span', { className: 'dh-stat-row-value' }, String(source.sessions ?? 0))),
                  statBar(source.sessions, sourceMax),
                  source.running ? h('span', { className: 'dh-stat-row-meta' }, tt('stats.running', { count: source.running })) : null)))),
        h('div', { className: 'dh-card dh-stats-card' },
          h('div', { className: 'dh-card-head' },
            h('span', { className: 'dh-card-title' }, tt('stats.models')),
            h('span', { className: 'dh-muted' }, String(models.length))),
          models.length === 0
            ? h('div', { className: 'dh-muted' }, tt('stats.noModels'))
            : h('div', { className: 'dh-stat-list' },
                models.map((model) => h('div', { className: 'dh-stat-row', key: model.model },
                  h('div', { className: 'dh-stat-row-head' },
                    h('span', { className: 'dh-stat-row-title', title: model.model }, model.model),
                    h('span', { className: 'dh-stat-row-value' }, compactNumber(model.total))),
                  statBar(model.total, modelMax),
                  h('div', { className: 'dh-stat-row-meta' },
                    `${model.sessions ?? 0} · ${tt('usage.input')} ${compactNumber(model.input)} · ${tt('usage.output')} ${compactNumber(model.output)}`))))))
      const statsView = h('div', { className: 'dh-list-page dh-stats-page' },
        h('div', { className: 'dh-scroll dh-stats-scroll' },
          status === 'loading' && !data.overview
            ? h('div', { className: 'dh-empty', role: 'status' }, tt('panel.loading'))
            : status === 'error' && !data.overview
              ? h('div', { className: 'dh-empty' },
                  h('span', { className: 'dh-empty-icon', 'aria-hidden': 'true' }, '⚠'),
                  tt('panel.loadError', { message: error || 'unknown' }),
                  h(IconButton, { label: EN['panel.retry'], onClick: refresh }, h(IconRefresh, { size: 16 })))
              : databaseError
                ? h('div', { className: 'dh-empty' },
                    h('span', { className: 'dh-empty-icon', 'aria-hidden': 'true' }, '⚠'),
                    tt('panel.loadError', { message: data.error }),
                    h(IconButton, { label: EN['panel.retry'], onClick: refresh }, h(IconRefresh, { size: 16 })))
                : h(React.Fragment, null,
                    h(Overview, { data, gatewayBusy, gatewayError, onGateway: gatewayControl, tt }),
                    h(JobsBanner, { jobs: data.jobs, onCancel: cancelJob, tt, cancellingIds }),
                    jobNotice ? h('div', { className: 'dh-inline-error', role: 'status' }, jobNotice) : null,
                    (error || data.error) ? h('div', { className: 'dh-inline-error', role: 'status' }, tt('panel.error', { message: error || data.error })) : null,
                    statsGrid)))

      const queueFollowup = (text, origin) => {
        followupSeqRef.current += 1
        const entry = {
          id: `followup-${Date.now().toString(36)}-${followupSeqRef.current}`,
          origin: origin ?? null,
          text,
        }
        setChatFollowups((previous) => [...previous, entry])
      }

      const chatView = h(ChatView, {
        sessionId: chatSessionId,
        jobId: chatJobId,
        setJobId: setChatJobId,
        pendingText: chatPendingText,
        pendingOrigin: chatPendingOrigin,
        setPendingText: setChatPendingText,
        setPendingOrigin: setChatPendingOrigin,
        cwd: chatCwd,
        setCwd: setChatCwd,
        jobs: data.jobs,
        source,
        refreshToken: sessionRefresh,
        notice: jobNotice,
        clearNotice: () => setJobNotice(null),
        ghost: chatGhost,
        followups: chatFollowups,
        onQueueFollowup: queueFollowup,
        chatBusy,
        chatDispatching,
        tt,
        onNewChat: startNewChat,
        onOpenRail: () => setRailOpen(true),
        onOpenSession: (sessionId) => {
          setOpenId(sessionId)
          setJobNotice(null)
        },
      })

      const rail = h(ChatRail, {
        sessions,
        currentId: chatSessionId,
        jobs: data.jobs,
        gateway: data.gateway,
        busy: chatBusy || chatFollowups.length > 0 || chatDispatching,
        tt,
        onNew: startNewChat,
        onSelect: (sessionId) => {
          setChatSessionId(sessionId)
          setJobNotice(null)
        },
        onShowAll: () => {
          setMode('stats')
          setOpenId(null)
          setRailOpen(false)
        },
        onPin: pinFromRail,
        onRename: renameFromRail,
        onArchive: archiveFromRail,
        onDelete: deleteFromRail,
        onDeleteMany: deleteManyFromRail,
        open: railOpen,
        onClose: () => setRailOpen(false),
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
                onDeleted: () => {
                  if (openId && openId === chatSessionId) {
                    setChatSessionId(null)
                    setChatJobId(null)
                    setChatPendingText(null)
                    setChatPendingOrigin(null)
                    setChatGhost(null)
                  }
                  setChatFollowups((previous) => previous.filter((entry) => entry.origin !== openId))
                  setOpenId(null)
                  setJobNotice(null)
                },
                onRefreshList: () => { void source.load() },
                onOpenChat: openSessionInChat,
              })
            : h(React.Fragment, null, header,
                mode === 'chat'
                  ? h('div', {
                      className: 'dh-chat-layout',
                      'data-rail': railOpen ? 'open' : 'closed',
                    },
                    rail,
                    h('div', { className: 'dh-chat-main' }, chatView),
                    h('button', {
                      type: 'button',
                      className: 'dh-rail-backdrop',
                      'aria-label': EN['common.close'],
                      title: EN['common.close'],
                      onClick: () => setRailOpen(false),
                    }))
                  : statsView)))
    }

    return {
      name: 'dsh-hermes-agent',
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'dsh-hermes-agent: dictionaries')
        const t = ctx.locale.bind(NS)
        ctx.effect(() => installStyles(), 'dsh-hermes-agent: styles')
        const source = createHermesSource()

        ctx.effect(
          () => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 24,
            label: () => t('panel.title'),
            locale: NS,
          }, ({ size }) => h(IconHermes, { size: typeof size === 'number' && size > 0 ? size : 16 }))),
          'dsh-hermes-agent: sidebar entry',
        )

        ctx.effect(
          () => ctx.slots.inject('main', () => ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
          }, (props) => h(Panel, { ...props, t, source }))),
          'dsh-hermes-agent: main panel',
        )
      },
    }
  },
})
