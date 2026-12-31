# dsh-hermes-agent

English | [简体中文](./README.zh-CN.md)

Open **Hermes** in the DeepSeek Harness sidebar to inspect and manage the local
Hermes Agent installation: gateway state and controls, conversations from
`~/.hermes/state.db`, transcripts, and new or continued chats through the
Hermes CLI. The panel opens on the **Chat** tab so you can talk to Hermes
directly.

## Install

Install from GitHub (default branch):

```sh
dsh plugin --profile web add github:shaowenchen/dsh-hermes-agent
```

Local `link:` / `file:` installs are deprecated. Develop from a checkout, push
the changes to GitHub, then run the upgrade command below so the profile
installs the GitHub source:

```sh
dsh plugin --profile web update dsh-hermes-agent
```

Restart `dsh web` afterwards. The package declares `dsh.bundle.patch`, so `dsh
plugin` also adds `dsh-hermes-agent` to the profile's `dsh.profile.bundles`.

Requirements: dsh `>=0.3.0-rc.1 <0.5.0`, Node `>=22` (the Host reads Hermes'
SQLite store through `node:sqlite`), a Hermes installation with `state.db`, and
the Hermes CLI. Linux systemd `--user` is required for the gateway control
buttons; without systemd the plugin falls back to `hermes gateway`.

### Upgrade

```sh
dsh plugin --profile web update dsh-hermes-agent
```

### Uninstall

```sh
dsh plugin --profile web remove dsh-hermes-agent
```

## UI

The panel polls every 1 s while a chat job or gateway transition is active and
every 8 s otherwise, and pauses while the page is hidden.

### Chat (default)

The **Chat** tab is a full-height conversation surface: a history rail on the
left and the transcript and composer on the right.

- The history rail lists recent conversations (pinned first, then by last
  activity) and has its own search. Selecting one loads it in place, without
  leaving the Chat tab. The current conversation is remembered in
  `localStorage`, so it survives a page reload. On narrow panels the rail
  collapses behind a toggle in the chat header.
- Type a message and press Enter (Shift+Enter inserts a newline). The first
  message starts a new Hermes session; later messages continue that session.
  While a turn runs, Enter (or the **Queue** button) queues a follow-up; it is
  sent when the running turn finishes, including follow-ups for a brand-new
  session once that session has been created.
- The first message can optionally set a working directory; empty uses the
  plugin's `defaultChatCwd`, otherwise the user home.
- Replies stream from `hermes chat --format stream-json`. Text deltas are
  rendered as Markdown as they arrive, the streamed tool calls appear as
  chips, and an active tool call shows “Running `<tool>`…”. The turn can be
  stopped from the composer or the reply header; queued follow-ups start after
  the stop.
- Transcript messages render Markdown: headings, lists, tables, block quotes,
  links, inline code and fenced code blocks (code blocks have their own copy
  button). Each message also has a copy button.
- When the first turn finishes, the new session opens automatically in the
  Chat tab and the finished reply stays visible while the transcript reloads.
  **Open in sessions** switches to the session detail; session detail has
  **Open in chat** to come back.
- Tool output and reasoning are not streamed into the chat bubble; after the
  turn completes they are read from `state.db` and shown collapsed.
- The composer stays enabled while a turn runs, showing both Stop and Queue.
  The chat header exposes pin/unpin for the current conversation.

Only one chat job runs at a time by default (`chatConcurrency: 1`) to protect
this machine's memory. Additional requests queue.

### Sessions tab overview

Four cards sit above the list:

- **Gateway**: service state, messaging platform chips, PID, memory, active
  agents, version and service unit, with Start / Stop / Restart buttons.
  Stop and restart ask for confirmation first.
- **Conversations**: total, running and open counts plus archived count.
- **Token usage**: cumulative input/output/cached tokens and estimated cost.
- **Models**: the top Hermes models by session count and tokens, plus total
  messages and tool calls.

### Conversation list

Sessions come from `state.db` and are ordered with pinned sessions first, then
by last activity. The toolbar filters by free-text search (title, source,
model, working directory, session id, first/last user message preview), source
(`weixin`, `local`, `cron`, `oneshot`, …), status (running / open / ended) and
archived sessions.

Status is derived as follows:

- `running`: the session has a live lease or a plugin chat job is running for it
- `open`: `ended_at` is empty and no live lease/job is present
- `ended`: `ended_at` is set

Each card shows the title or preview, source, status, model, message count,
tokens and last activity. Clicking it opens the conversation.

### Conversation view

- Header with back, pin, rename and delete actions, title, status/source
  badges, model, working directory, message/tool counts, token total and cost.
- Transcript: active messages only (`active = 1`), with hidden internal rows
  omitted. User, assistant and tool rows are shown separately. Tool output and
  reasoning are collapsed by default. Individual message text is capped at
  6,000 characters; tool output remains collapsible.
- “Load earlier messages” paginates by message id (80 messages per request).
- Composer sends the next message through `hermes chat --query-file … --format
  stream-json --resume <id>`. While a job is queued or running, the composer is
  disabled and a job banner offers Cancel.

### Starting a conversation

The **New chat** button in the header switches to the Chat tab and resets it to
a fresh conversation. The job runs `hermes chat` without `--resume`; when it
finishes, the new session opens in the Chat tab. Hermes decides the session
source for finite runs (normally `oneshot` when routed through a running
gateway).

### Gateway controls

On Linux the Host uses `systemctl --user` for the configured unit
(`hermes-gateway` by default). `start`, `stop` and `restart` are issued with
`--no-block`, so the request returns immediately and the UI follows the
transition by polling. If the unit is not loaded, actions fall back to `hermes
gateway <action>`. The service unit, PID, state and platforms are also read from
`gateway_state.json`.

The gateway is independent from DSH; restarting it does not restart DSH.

## Agent tool

The Host registers the model-facing `hermes_manage` tool:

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
  delete                    id or ids, confirm: true
```

`send` is asynchronous: it returns a job id; use `job` to poll. Delete requires
an explicit `confirm: true`; pass `ids` to delete several sessions in one call.

## HTTP API

The Host registers an authenticated exact Fetch route on the `/api` channel:

- `GET /api/dsh.hermes?limit=200&source=all&status=all&archived=include&query=`
  returns `{ ok, generatedAt, home, stateDb, sessions, overview, listInfo,
  gateway, jobs, error }`.
- `POST /api/dsh.hermes` with one of:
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

Errors return HTTP 400 with `{ ok: false, error }`.

## CLI (offline)

The package ships `dsh-hermes`, which reads the same Hermes state without the
web server:

```sh
dsh-hermes status [--json]
dsh-hermes list [--query TEXT] [--source SOURCE] [--status running|open|ended] \
                [--archived exclude|include|only] [--limit N] [--json]
dsh-hermes show <session-id> [--limit N] [--before MESSAGE-ID] [--json]
dsh-hermes gateway [status|start|stop|restart] [--json]
```

`--home` and `--binary` override Hermes discovery. Otherwise the CLI uses
`$HERMES_HOME` or `~/.hermes`. The CLI does not start chats; use the panel or
`hermes chat`.

## Configuration

The bundle row can be configured in the profile patch:

| Key | Default | Meaning |
|---|---|---|
| `home` | `$HERMES_HOME` or `~/.hermes` | Hermes home; supports `~/` |
| `binary` | auto-detect | Hermes CLI path |
| `serviceUnit` | `hermes-gateway` | systemd `--user` unit |
| `defaultChatCwd` | user home | working directory for new chats |
| `chatConcurrency` | `1` | concurrent `hermes chat` processes |

## Data model and limits

- `state.db` is read for session lists and transcripts. Renames, pins and deletes
  use `hermes sessions rename|pin|unpin|delete` so Hermes' own checks run;
  archive and unarchive update the session's `archived` flag and its compression
  lineage directly in `state.db`.
- Transcripts use `messages.active = 1`; compacted/hidden rows are not shown.
- Message text is truncated to 6,000 characters and reasoning to 2,500
  characters in the API payload.
- Session list reads at most 2,000 rows and returns up to 200 by default
  (2,000 maximum through the API).
- Chat jobs run as child processes and exist only for the current DSH Host
  lifetime. They are terminated when the plugin unloads.
- Chat messages are written to a private temporary file and passed with
  `--query-file`; they are not placed in the process argument list.
- Tools that need interactive approval may not run in the headless CLI. The
  plugin does not pass `--yolo`.

## Development

```sh
npm install
npm test
```

The tests cover the pure helpers, a temporary Hermes SQLite store with a fake
Hermes CLI, the browser panel in jsdom, and a real `dsh plugin --profile … add`
installation into a temporary DSH home.

## Files

| Path | Role |
|---|---|
| `lib/index.js` | Host plugin: Fetch route, `hermes_manage` tool |
| `lib/store.js` | Hermes SQLite reader, gateway control, chat job queue |
| `lib/core.js` | Pure mapping/parsing helpers shared with the CLI and tests |
| `lib/config.js` | Plugin configuration schema |
| `lib/client.js` | Browser half: sidebar entry + Hermes panel |
| `bin/dsh-hermes.js` | Offline CLI |
| `cordis.patch.yml` | Bundle patch inserting the Host row |
| `locale/{zh,en}.json` | Plugin manager title and description |
| `icon.svg` | Plugin icon |

## License

[MIT](./LICENSE)
