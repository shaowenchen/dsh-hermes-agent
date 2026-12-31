# dsh-hermes-agent

[English](./README.md) | 简体中文

在 DeepSeek Harness 侧边栏中打开 **Hermes**，查看并管理本机的 Hermes Agent
安装：网关状态与控制、来自 `~/.hermes/state.db` 的会话、对话记录，以及通过
Hermes CLI 新建或继续聊天。面板默认打开 **Chat** 标签页，可以直接和 Hermes
对话。

## 安装

从 GitHub 安装（默认分支）：

```sh
dsh plugin --profile web add github:shaowenchen/dsh-hermes-agent
```

本地 `link:` / `file:` 安装已废弃。请在本地 checkout 中开发并推送到 GitHub 后，
运行下面的升级命令，让 profile 从 GitHub 源安装：

```sh
dsh plugin --profile web update dsh-hermes-agent
```

安装后重启 `dsh web`。该包声明了 `dsh.bundle.patch`，因此 `dsh plugin` 也会把
`dsh-hermes-agent` 加入 profile 的 `dsh.profile.bundles`。

依赖要求：dsh `>=0.3.0-rc.1 <0.5.0`，Node `>=22`（Host 通过 `node:sqlite`
读取 Hermes 的 SQLite 存储），已安装 Hermes 且存在 `state.db`，并具备 Hermes
CLI。网关控制按钮需要 Linux systemd `--user`；没有 systemd 时，插件回退到
`hermes gateway`。

### 升级

```sh
dsh plugin --profile web update dsh-hermes-agent
```

### 卸载

```sh
dsh plugin --profile web remove dsh-hermes-agent
```

## 界面

当聊天任务或网关状态切换正在进行时，面板每秒轮询一次；其他情况下每 8 秒轮询一次；
页面隐藏时暂停。

### Chat（默认）

**Chat** 标签页是一个占满高度的对话界面：左侧是历史栏，右侧是对话记录和输入框。

- 历史栏列出最近的会话（置顶的在前，其余按最近活动排序），并配有独立的搜索框。
  选中某个会话后，它会在原地加载，不会离开 Chat 标签页。当前会话记录在
  `localStorage` 中，刷新页面后仍然保留。面板较窄时，历史栏会收起到聊天头部的一个
  开关之后。
- 输入消息后按 Enter 发送（Shift+Enter 插入换行）。第一条消息会新建一个 Hermes
  会话，后续消息继续该会话。回合运行期间按 Enter（或 **Queue** 按钮）会排队一条
  后续消息；当前回合结束后自动发送，新会话的后续消息也会在会话创建完成后发送。
- 第一条消息可以选择性地指定工作目录；留空时使用插件的 `defaultChatCwd`，未配置
  则使用用户主目录。
- 回复通过 `hermes chat --format stream-json` 流式输出。文本增量到达时按 Markdown
  渲染，流式工具调用显示为标签，正在执行的工具调用显示 “Running `<tool>`…”。
  可以从输入框或回复头部停止当前回合；停止后，排队的后续消息开始执行。
- 对话消息按 Markdown 渲染：标题、列表、表格、引用、链接、行内代码和围栏代码块
  （代码块自带复制按钮）。每条消息也都有复制按钮。
- 首个回合完成后，新会话会自动在 Chat 标签页中打开，对话记录重新加载期间已完成的
  回复会保持可见。**Open in sessions** 会切换到会话详情；会话详情中有
  **Open in chat**，可以返回聊天。
- 工具输出和思考过程不会流式进入聊天气泡；回合结束后，它们会从 `state.db` 读取并以
  折叠形式显示。
- 回合运行期间输入框保持可用，同时显示 Stop 和 Queue。聊天头部提供当前会话的
  置顶/取消置顶操作。

默认一次只运行一个聊天任务（`chatConcurrency: 1`），以保护本机内存。更多请求会
排队。

### Sessions 标签页概览

列表上方有四张卡片：

- **Gateway**：服务状态、消息平台标签、PID、内存、活跃 agent 数、版本和服务单元，
  并提供 Start / Stop / Restart 按钮。Stop 和 Restart 会先要求确认。
- **Conversations**：总会话数、运行中数量、打开中数量，以及已归档数量。
- **Token usage**：累计输入/输出/缓存 token 数与预估费用。
- **Models**：按会话数和 token 数排名靠前的 Hermes 模型，以及消息总数和工具调用
  总数。

### 会话列表

会话来自 `state.db`，置顶会话在前，其余按最近活动排序。工具栏支持按自由文本搜索
（标题、来源、模型、工作目录、会话 ID、首条/末条用户消息预览）、来源（`weixin`、
`local`、`cron`、`oneshot` 等）、状态（running / open / ended）和是否归档来筛选。

状态按以下规则推导：

- `running`：会话有活跃 lease，或插件正在为它运行聊天任务
- `open`：`ended_at` 为空，且没有活跃 lease/任务
- `ended`：`ended_at` 已设置

每张卡片显示标题或预览、来源、状态、模型、消息数、token 数和最近活动时间。点击卡片
会打开该会话。

### 会话详情

- 头部包含返回、置顶、重命名和删除操作，以及标题、状态/来源徽标、模型、工作目录、
  消息/工具数量、token 总数和费用。
- 对话记录：只显示活跃消息（`active = 1`），隐藏的内部行会被省略。用户、助手和工具
  行分开显示。工具输出和思考过程默认折叠。单条消息文本最多显示 6,000 个字符；
  工具输出仍可展开。
- “Load earlier messages” 按消息 ID 分页，每次请求 80 条消息。
- 输入框通过 `hermes chat --query-file … --format stream-json --resume <id>` 发送下一条
  消息。任务排队或运行期间，输入框被禁用，任务横幅提供 Cancel。

### 新建会话

头部的 **New chat** 按钮会切换到 Chat 标签页并重置为空白会话。任务运行时不带
`--resume` 的 `hermes chat`；完成后，新会话会在 Chat 标签页打开。有限任务的会话来源
由 Hermes 决定（经运行中的网关时通常为 `oneshot`）。

### 网关控制

在 Linux 上，Host 使用 `systemctl --user` 操作配置的服务单元（默认
`hermes-gateway`）。`start`、`stop` 和 `restart` 均带 `--no-block` 发出，因此请求会
立即返回，界面随后通过轮询跟踪状态变化。如果服务单元尚未加载，操作会回退到
`hermes gateway <action>`。服务单元、PID、状态和消息平台也会从 `gateway_state.json`
读取。

网关独立于 DSH；重启网关不会重启 DSH。

## Agent 工具

Host 注册了面向模型的 `hermes_manage` 工具：

```
action: status | list | read | send | job | cancel | gateway | rename | pin | archive | delete
  status                    gateway state + session/token overview
  list                      query, source, status, archived, limit
  read                      id, limit, before
  send                      message, optional id (omit for a new session), cwd
  job / cancel              jobId
  gateway                   gatewayAction: start | stop | restart
  rename                    id, title
  pin                       id, pinned
  archive                   id, archived (default true)
  delete                    id 或 ids，confirm: true
```

`send` 是异步的：它返回一个 job ID，可调用 `job` 轮询。删除必须显式传入
`confirm: true`；传入 `ids` 可一次删除多个会话。

## HTTP API

Host 在 `/api` 通道上注册了一个需要认证的精确 Fetch 路由：

- `GET /api/dsh.hermes?limit=200&source=all&status=all&archived=include&query=`
  返回 `{ ok, generatedAt, home, stateDb, sessions, overview, listInfo, gateway, jobs, error }`。
- `POST /api/dsh.hermes`，请求体为以下之一：
  - `{ op: "session", id, limit?, before? }`
  - `{ op: "send", id?, message, cwd? }`
  - `{ op: "cancel", jobId }`
  - `{ op: "job", jobId }`
  - `{ op: "gateway", gatewayAction }`
  - `{ op: "rename", id, title }`
  - `{ op: "pin", id, pinned }`
  - `{ op: "archive", id, archived? }`
  - `{ op: "delete", id }`
  - `{ op: "deleteMany", ids }`

出错时返回 HTTP 400 和 `{ ok: false, error }`。

## CLI（离线）

本包自带 `dsh-hermes`，无需 Web 服务器即可读取同一份 Hermes 状态：

```sh
dsh-hermes status [--json]
dsh-hermes list [--query TEXT] [--source SOURCE] [--status running|open|ended] \
                [--archived exclude|include|only] [--limit N] [--json]
dsh-hermes show <session-id> [--limit N] [--before MESSAGE-ID] [--json]
dsh-hermes gateway [status|start|stop|restart] [--json]
```

`--home` 和 `--binary` 可以覆盖 Hermes 的自动发现路径；否则 CLI 使用
`$HERMES_HOME` 或 `~/.hermes`。CLI 不发起聊天；请使用面板或 `hermes chat`。

## 配置

可以在 profile patch 中配置 bundle 行：

| 键 | 默认值 | 含义 |
|---|---|---|
| `home` | `$HERMES_HOME` 或 `~/.hermes` | Hermes 主目录；支持 `~/` |
| `binary` | 自动探测 | Hermes CLI 路径 |
| `serviceUnit` | `hermes-gateway` | systemd `--user` 服务单元 |
| `defaultChatCwd` | 用户主目录 | 新聊天的默认工作目录 |
| `chatConcurrency` | `1` | 并发运行的 `hermes chat` 进程数 |

## 数据模型与限制

- `state.db` 用于读取会话列表和对话记录。重命名、置顶和删除通过 `hermes sessions
  rename|pin|unpin|delete` 执行，以便 Hermes 自身的校验生效；归档/取消归档会直接更新
  `state.db` 中该会话及其压缩链的 `archived` 标志。
- 对话记录使用 `messages.active = 1`；已压缩/隐藏的行不会显示。
- API 返回内容中，消息文本截断到 6,000 个字符，思考过程截断到 2,500 个字符。
- 会话列表最多读取 2,000 行，默认返回最多 200 条（通过 API 最多可返回 2,000 条）。
- 聊天任务以子进程运行，只存在于当前 DSH Host 生命周期内；插件卸载时会被终止。
- 聊天消息会写入私有的临时文件，并通过 `--query-file` 传入；不会出现在进程参数列表
  中。
- 需要交互式批准的工具在无终端 CLI 中可能无法运行。插件不会传入 `--yolo`。

## 开发

```sh
npm install
npm test
```

测试覆盖纯函数辅助工具、带 fake Hermes CLI 的临时 Hermes SQLite 存储、jsdom 中的
浏览器面板，以及在临时 DSH home 中执行真实 `dsh plugin --profile … add` 的安装流程。

## 文件

| 路径 | 作用 |
|---|---|
| `lib/index.js` | Host 插件：Fetch 路由、`hermes_manage` 工具 |
| `lib/store.js` | Hermes SQLite 读取、网关控制、聊天任务队列 |
| `lib/core.js` | 与 CLI 和测试共享的纯映射/解析辅助函数 |
| `lib/config.js` | 插件配置 schema |
| `lib/client.js` | 浏览器端：侧边栏入口与 Hermes 面板 |
| `bin/dsh-hermes.js` | 离线 CLI |
| `cordis.patch.yml` | 插入 Host 行的 bundle patch |
| `locale/{zh,en}.json` | 插件管理器的标题与描述 |
| `icon.svg` | 插件图标 |

## License

[MIT](./LICENSE)
