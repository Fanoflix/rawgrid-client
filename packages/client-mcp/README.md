# @rawgrid/client-mcp

Lets a browser tab offer MCP tools to an agent running on your machine, such as Claude Code, Codex or Cursor. [Rawgrid](https://fanoflix.github.io/rawgrid-client/)'s MD Builder uses it for live mode: your agent reads the document you are reviewing and answers each comment as soon as you post it.

There is no hosted server and nothing is written to your project folders. Your agent starts this package itself, as an ordinary MCP server.

## How it works

```
agent ──stdio──► @rawgrid/client-mcp ──ws://127.0.0.1:47821–47850──► browser tab
```

1. Your agent starts the server over stdio when its session starts.
2. The server listens for the tab on `127.0.0.1`, on the first free port from 47821 to 47850, so several agent sessions can run at once.
3. The tab finds the server, the user clicks connect, and the tab sends the list of tools it offers.
4. The server tells the agent its tool list changed. Each tool call goes to the tab, and the tab's answer comes back as the tool result.

If the tab is not connected, for example while the page reloads, a call waits up to 30 seconds for it to come back before failing. The tab's tools stay listed while it is away, and the agent is only told the tool list changed when a tab registers a different set, so a reload never makes tools disappear. A call cut off by a disconnect is sent again only if the tool is marked read-only (`annotations.readOnlyHint: true`). Any other tool reports that its change may or may not have been applied, because the tab might have applied it before the connection dropped.

Every agent process that loads your MCP config starts this server, including idle ones such as Claude Code's pre-warmed background sessions. So tabs should connect on their own only to sessions with a non-null `lastAgentCallAt`, meaning the agent has actually started using rawgrid.

Tabs find sessions with `GET http://127.0.0.1:<port>/hello`, which answers allowed origins with the same hello message the WebSocket sends. Browsers fail fast on closed ports with `fetch`, while WebSocket attempts are queued and slow.

Until a tab connects, the agent only sees three tools:

| Tool | What it does |
| --- | --- |
| `client_status` | Says whether a tab is connected, which tools it offers, and how the user connects one. |
| `list_client_tools` | Lists the tab's tools. For agents that ignore tool list changes. |
| `call_client_tool` | Calls one of the tab's tools by name. For agents that ignore tool list changes. |

## Set up

Claude Code, with the plugin (recommended). It adds this server and wakes a chat when you comment on its document:

```bash
claude plugin marketplace add Fanoflix/rawgrid-client && claude plugin install rawgrid@rawgrid
```

Restart your chats afterwards. If you added the server with `claude mcp add` before, you can leave it: Claude Code runs only one of the two.

Claude Code, server only. You tell the chat to start each time:

```bash
claude mcp add --scope user rawgrid -- npx -y @rawgrid/client-mcp@latest
```

Optionally, run `/permissions` in Claude Code and add allow rules for `mcp__plugin_rawgrid_rawgrid` (plugin) and `mcp__rawgrid` (server only). A chat that asks before each tool then never waits for your yes in the terminal.

`@latest` makes npx check for a new version each time the agent starts, instead of reusing a cached copy, so the server keeps up with the Rawgrid page. `--scope user` makes it available in every project. Without it, Claude Code adds the server only to the project you ran the command in.

Codex:

```bash
codex mcp add rawgrid -- npx -y @rawgrid/client-mcp@latest
```

Cursor, in `~/.cursor/mcp.json`:

```json
{ "mcpServers": { "rawgrid": { "command": "npx", "args": ["-y", "@rawgrid/client-mcp@latest"] } } }
```

Then open MD Builder in Rawgrid at [fanoflix.github.io/rawgrid-client/tools](https://fanoflix.github.io/rawgrid-client/tools), click **Live** and pick the chat. With the plugin that's all. Without it, send your agent the one sentence the live panel shows.

## Waking a chat

An agent that finished its turn doesn't notice a new comment. The Claude Code plugin in `plugins/claude-code` fixes that with a background hook (`hooks/wait.sh`), which starts with the chat and again after every turn:

1. The hook finds the server its own chat started and calls `GET /wait?pid=<chat pid>`. The server holds that request open.
2. When a comment needs an answer, the tab sends `attention`. If the agent hasn't read the comment 600 ms later, the server answers the request with a short fixed message.
3. The hook passes that message on, which wakes the chat. The agent reads the comments, answers them and ends its turn, and the hook starts waiting again.

A chat is woken once per comment, so an agent that ignores a comment can't loop.

## Security

- The server listens on `127.0.0.1` only, never on your network.
- It accepts a WebSocket only when the `Origin` header is `https://fanoflix.github.io` or the local dev server (`http://rawgrid.localhost:3500`, `http://localhost:5173`, `http://127.0.0.1:5173`). Browsers set `Origin` themselves, so other websites cannot connect. Add more with `--allow-origin <origin>`.
- In Claude Code, it reads the chat's name from `~/.claude/sessions` and sends it to the tab, so you can tell chats apart. It sends nothing else from that folder.
- `/wait` answers only requests that carry the `x-rawgrid-hook` header, have no `Origin`, and name a parent process of the server. Web pages can't send that.
- The tab can only say which comment number needs an answer. The message that wakes the chat is fixed text in this package, so a page can't put its own words into your chat that way.
- It also checks the `Host` header, which blocks DNS rebinding.
- One tab at a time. A second tab that connects takes over and the first one is told.
- The server reads files only for the tab that holds the session, and only inside the folder the agent started in. It reads image files (png, jpg, gif, webp, avif and svg, up to 10 MB each), and it reads the first line of files named like the open document to find it. It follows symlinks only when they stay inside that folder, and it never writes files.

## Protocol

All messages are JSON over the WebSocket.

Server to tab:

| Message | When |
| --- | --- |
| `{ type: "hello", protocol: "rawgrid-client-mcp", version: 2, session, isTaken }` | Right after the tab connects. `session` has `id`, `cwd`, `pid`, `startedAt`, `agent` (`{ name, version }` once the agent has said hello) `lastAgentCallAt` (when the agent last called any rawgrid tool, or `null`) and `host` (`{ kind: "terminal" | "background" | "unknown", app }`, found by walking the process's ancestors with `ps`, so a tab can tell a terminal session from a background one). From 0.4.0 it also has `canWake` (a hook has waited for this chat) and `waitingSince` (when the current wait started, or `null` while the chat is busy). |
| `{ type: "session", session, isTaken }` | Whenever the session or its owner changes. |
| `{ type: "call", id, tool, args }` | The agent called one of the tab's tools. |
| `{ type: "located", id, path, candidates }` | The answer to `locate`. `path` is the file's absolute path, or `null` when no file or more than one file matches. `candidates` lists up to 5 matches, so the agent can pick one when several files share the name and first line. |
| `{ type: "image", id, ok: true, path, mime, size, data? }` or `{ type: "image", id, ok: false, reason }` | The answer to `read-image`. `path` is the real absolute path and `data` is base64. `reason` is `image_not_found`, `not_an_image`, `outside_project` or `image_too_large`. |
| `{ type: "replaced" }` | Another tab took over. |

Tab to server:

| Message | When |
| --- | --- |
| `{ type: "register", client: { name }, tools: [{ name, description, inputSchema, annotations? }] }` | To take the session and offer tools. Tools use the same shape as MCP and WebMCP. Set `annotations.readOnlyHint` on tools that only read, so they are retried after a reconnect. |
| `{ type: "result", id, ok: true, value }` or `{ type: "result", id, ok: false, error }` | The answer to a call. Errors reach the agent as tool errors. |
| `{ type: "locate", id, name, firstLine, hint? }` | Finds the open document in the agent's folder: the one file with that name whose first non-blank line is `firstLine`. It skips hidden folders and folders like `node_modules` and `dist`. `hint` is a path to try first. Needs version 2. |
| `{ type: "read-image", id, path, includeData }` | Reads an image inside the agent's folder. `path` is absolute or relative to that folder. Set `includeData` to `false` to only check the file. Needs version 2. |
| `{ type: "attention", seq, sinceSeq }` | A comment needs an answer. `seq` is its number, or `null` when nothing is waiting anymore. `sinceSeq` is the last number the agent read, or `null` if it hasn't read the document. Send it only when `session.canWake` is present (0.4.0 and later). |

A call times out after 120 seconds, so a tab tool that waits must return before then.

## Develop

```bash
yarn workspace @rawgrid/client-mcp build
claude mcp add rawgrid --scope user -- node "$(pwd)/packages/client-mcp/dist/cli.js"
```

Use `--scope user`. Without it, Claude Code adds the server only to the project you ran the command in, and sessions in other projects won't see it. Rebuild after changing the package and start a new agent session to pick it up.

Tests run with the rest of the repo: `yarn test`.
