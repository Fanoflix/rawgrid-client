# Rawgrid agent guide

Rawgrid is a browser-only developer toolbox. Every tool runs client side, sits in a resizable grid, and keeps its state in IndexedDB. Read this file before changing anything, and keep it current when you add a tool or hit a new gotcha.

## Stack

- React 19, TypeScript 5.9 with `strict`, `verbatimModuleSyntax` and `erasableSyntaxOnly` (no enums, no namespaces, no parameter properties).
- Vite 7, Tailwind CSS 4 with OKLCH tokens, shadcn components built on Base UI, all with `rounded-none`.
- react-resizable-panels 4 for the grid, dnd-kit for dragging spaces, CodeMirror 6 for JSON editors, idb for IndexedDB.
- Vitest for pure logic. Run `yarn test`. There is no DOM test environment, so keep tested code free of `window` and `document` at module top level.
- Package manager is Yarn 4. Use `yarn add`, never npm.

Commands: `yarn dev` (serves `http://rawgrid.localhost:3500/rawgrid-client/`), `yarn build` (runs `tsc -b` first), `yarn lint`, `yarn test`.

## Where things live

| Path | What it is |
| --- | --- |
| `src/main.tsx` | Router. `/` is the landing page, `/tools` is the grid. StrictMode is on. |
| `src/App.tsx` | Renders the grid from `GRID_TREE`, wires drag and drop, command palette, theme and layout commands. |
| `src/lib/tool-registry.tsx` | `ToolId` union and `TOOL_REGISTRY`, which joins each tool's name, summary and help from `src/copy/tools.ts` with its icon and component. |
| `src/lib/tool-status.ts` | The live value each tool shows in the focus list. Tools report it with `useReportToolStatus`, the list reads it with `useToolStatus`. |
| `src/lib/use-tool-depth.ts` | Whether a tool is `raised`, `resting` or `level` (nothing raised yet), from `RAISE_COMMAND`. |
| `src/components/tool-header.tsx` | The name bar above every tool in the grid, and the taller header in focus mode. |
| `src/components/focus-list.tsx` | The list of tools on the left in focus mode. |
| `src/copy/` | Every text the app shows, one `*_COPY` object per area or tool. See "UI copy". |
| `src/lib/links.ts` | Outside links: the repo and the credited authors. |
| `src/lib/layout-config.ts` | Slot order, default hidden slots, the grid tree, layout state shape, reconciliation and persistence. |
| `src/lib/use-layout.ts` | Layout state hook: swap, hide, show, reset, panel sizes, readiness. |
| `src/lib/storage.ts` | The one IndexedDB database. Tool payloads and app-level values. |
| `src/lib/file-tab.ts` | Tabs opened from a `.md` file on the computer: takes the file from Chrome, gives the tab an id, remembers the file. |
| `src/lib/use-tool-state.ts` | The hook every tool uses to persist its state. |
| `src/lib/use-font.ts` | Font size with optional persistence per tool, multiplied by the global font scale. |
| `src/lib/font-scale.ts` | Font scale levels, their percentages and palette commands. Pure, unit tested. |
| `src/lib/use-font-scale.ts` | Global font scale store. Sets `--font-scale` on `<html>`. |
| `src/lib/use-overflow-tooltip.ts` | Finds cut-off text under the pointer inside `[data-overflow-tooltip]` areas. |
| `src/lib/custom-theme.ts` | Custom colors and fonts: defaults, font options, the CSS they produce, readable text on primary. A custom background also sets the text, card, popover, muted, accent, border and input colors from it (`backgroundDeclarations`). Pure, unit tested. |
| `src/lib/use-custom-theme.ts` | Custom theme store. Writes the `<style id="custom-theme">` element and localStorage. |
| `src/lib/settings-json.ts` | The settings JSON: export with every key, strict parsing, and finding color and font values in the editor's syntax tree. Pure, unit tested. |
| `src/lib/settings-field-widgets.ts` | CodeMirror widgets that put a color swatch or a font ▾ before each pickable value in the settings JSON. |
| `src/lib/use-settings-popover.ts` | Settings popover open state and the "ESC goes back to the palette" rule. |
| `src/components/settings-popover.tsx` | The settings popover under the cog: font size, fonts, theme mode and colors, and the "Edit in JSON" view. It has no backdrop, so changes show on the page while it is open. |
| `src/components/edit-spaces-exit-dialog.tsx` | Asks whether to keep layout changes when ESC leaves edit spaces mode. |
| `src/components/kbd.tsx` | The one keyboard shortcut chip (secondary background). Use it for every shortcut shown in the UI. |
| `src/components/overflow-tooltip.tsx` | The one instant tooltip for cut-off header text, mounted once in `App.tsx`. |
| `src/components/hint.tsx` | `Hint`, the small instant tooltip for hover hints. Use it instead of `title` attributes. Wrap a disabled button in a `span` so the hint still shows. |
| `src/lib/client-mcp.ts` | Tab side of `@rawgrid/client-mcp`: finds agent sessions on the local ports, connects, registers tools and answers calls. |
| `packages/client-mcp/` | The `@rawgrid/client-mcp` npm package, a Yarn workspace. A stdio MCP server the agent starts, plus a `127.0.0.1` WebSocket the tab connects to. Its README documents the protocol. |
| `src/lib/command-bus.ts` | Tiny pub/sub. Commands are strings, payloads are strings. |
| `src/lib/command-search.ts` | Ranked matcher behind the command palette. |
| `src/components/command-palette.tsx` | The palette and its `COMMAND_ACTIONS` list. Labels and groups come from `COMMAND_COPY`. |
| `src/components/top-navbar.tsx` | Top bar, hover hint, edit mode controls. |
| `src/components/ui/*` | shadcn primitives. `resizable.tsx` wraps react-resizable-panels. |
| `src/components/json-editor.tsx` | CodeMirror editor hard-wired for JSON. `isFoldable` turns on folding; only JSON Prettify uses it today. |
| `src/lib/json-fold.ts` | Pure folding logic on the lezer JSON tree: every multi-line object and array with its path (`$."user"."roles"`, `$."orders"[0]`) and depth, folded ranges back to paths, and the `4 keys` / `2 items` labels. Unit tested. |
| `src/lib/json-folding.ts` | The CodeMirror side: fold gutter, count placeholders, fold keys, `foldEveryLevel`, and keeping folds by path when the document is replaced. |
| `src/tools/<id>/` | One folder per tool. See the blueprint. |
| `src/tools/differ/merge-editor.tsx` | Wraps `@codemirror/merge`'s `MergeView`. Pushes outside text in with the `externalSync` annotation, reports a `DiffSummary`, and handles file drops on each column. |
| `src/tools/differ/lib/merge-editor-extensions.ts` | The differ's CodeMirror theme, font and language compartments, and the update helpers. Diff colors are the `--diff-added` and `--diff-removed` tokens and the `.differ-merge` rules in `index.css`. |
| `src/pages/landing.tsx` | Marketing page. Its `TOOLS` list only holds tool ids and icons; names and summaries come from `TOOL_COPY`. The hero is `public/landing/launch.mp4`, autoplaying muted on a loop with an unmute button. |
| `src/index.css` | Theme tokens, dark mode, keyframes, and per-tool CSS such as `.md-doc`. |

## Persistence

There is one database, `rawgrid-tools`, currently version 2, with two stores:

- `tool-state`, keyed by a tool string, holding `{ tool, payload, updatedAt }`. The payload is always a string. One row per key, upserted.
- `app-state`, a key-value store for structured values: the grid layout, the timer run, the timer alarm claim, the video player's `File`, and the md-builder file handle.

Use the hooks and helpers, not idb directly:

- `useToolState({ tool, initialValue, serialize, deserialize })` for anything a tool owns. It hydrates once, debounces writes by 400ms, flushes the pending write on unmount, and never overwrites a value the user edited before hydration finished. `tool: null` disables persistence.
- `readAppState`, `writeAppState`, `deleteAppState` and `subscribeAppState` for app-level values. Writes broadcast to other tabs through a `BroadcastChannel`.
- `readAppStateWithLocalStorageFallback` migrates a legacy localStorage key once, then deletes it.

Theme, font scale and the custom theme are the exceptions. They stay in localStorage because `index.html` reads them before first paint to avoid a flash, and `use-theme-toggle.ts`, `use-font-scale.ts` and `use-custom-theme.ts` are shared external stores so every caller sees the same value. The font scale key is `font-scale` and holds the level, -1 to 5. The custom theme is stored twice: `custom-theme` holds the values and `custom-theme-css` holds the CSS built from them, so `index.html` only has to drop that CSS into a `<style>` element without knowing the format.

Rules:

- `serialize` and `deserialize` must be module-level functions, and object `initialValue`s must be memoized. They are effect dependencies. An inline function re-hydrates on every render.
- `deserialize` must validate every field and fall back to a default. Stored data can be from any older version of the app.
- Keys are free-form strings. Convention is the tool id, with a suffix for secondary values: `md-builder:font-size`, `timer:sound`.
- Bumping the database version needs a migration in the `upgrade` callback in `storage.ts`. Only await IndexedDB requests inside it.

## Opening files from the computer

- `public/manifest.webmanifest` makes the site installable and registers it for `.md` and `.markdown`. Once a user installs Rawgrid from Chrome, double-clicking a file launches `/?/tools&file=new`. The action uses the `/?/` form so it skips the `404.html` redirect, which would lose the file.
- `launch_handler` is `navigate-new`, so each file gets its own tab. Whether that is a normal tab or an app window is the user's choice in Chrome's app settings.
- `main.tsx` waits for `prepareFileTab()` before the first render. It takes the handle from `launchQueue`, stores it in `app-state` under `file-tab:<id>`, and rewrites the URL to `?file=<id>`. The id is known before any hook runs, so hydration never reads another tab's state. The same file always gets the same id (`isSameEntry`), and only the 50 most recent files are kept, plus any with unsaved comments.
- In a file tab, md-builder's own state is stored per file: `scopedToolKey("md-builder", id)` gives `md-builder@<id>`. Use it for any new md-builder state that belongs to one document. Without it, a reload would show whichever document was saved last in any tab.
- A file tab opens with md-builder focused and never saves the layout, so it can't put the user's normal tab in focus mode.
- On load the file is read from disk again. If the tab closed with unsaved comments (`unsavedSince` holds the file's modified time they were based on), the stored document is kept instead and the usual "changed on disk" check compares against that time.
- After Chrome restarts, a stored handle needs permission again. The tab shows its stored document, and the first click asks for access and then opens the file the same way as above (`needsFileAccess`).
- A file tab never picks an agent session on its own. It reconnects only to the session chosen for that file, and only while Chrome still allows writing to it. Clicking connect asks for that permission.

## Grid and layout

- The grid is a tree in `GRID_TREE`. Groups have string ids. Slots are numbered and render as panels with id `slot-N`. Sizes in the tree are percentages used only when nothing is stored.
- Every tool has exactly one slot. `SLOT_COUNT` is the length of `DEFAULT_TOOLS_BY_SLOT`. Adding a tool appends a slot. Saved layouts keep their existing assignments, hidden slots and sizes, and the new tool lands in the new slot. Removed or unknown tools are replaced in place by whichever registered tools are missing. Always append new slots at the end of `DEFAULT_TOOLS_BY_SLOT`, never insert in the middle, or stored assignments shift.
- GitHub Pages serves `index.html` with a 10-minute cache. A reload on `/tools` goes through `public/404.html`, which redirects to `/?/tools` with a timestamp so the browser never reuses a pre-deploy copy; the script in `index.html` strips that timestamp. Keep both in sync.
- Hidden slots are not rendered. The visible siblings are rescaled to fill the group.
- Panel sizes are saved per panel id from `onLayoutChanged` and restored through `defaultLayout` only when every visible panel in the group has a stored size. The library keeps its own in-memory layouts during a session, so reset bumps a `layoutVersion` key to remount the grid.
- The layout hydrates asynchronously. The grid renders only once `isReady` is true.
- Focus mode (`focusedToolId` in the layout state) keeps every tool mounted. The grid container gets `visibility: hidden` and the focused `GridSlot` overrides it back to visible while positioned fixed below the top bar. Escape, the hotkey and the focus mode button exit it. A palette command aimed at another visible tool exits it too, which only works because the other tools stay mounted and keep their command subscriptions.
- The "Focus mode" button sits left of "Edit spaces" in the top bar and toggles with `⌘⇧F` (`Ctrl⇧F` elsewhere). It focuses the last hovered tool, or the first visible one. While a tool is focused the button is hidden, because the focus header has "Exit focus". Every name bar also has its own focus button.
- Focusing a hidden tool does not unhide it. Its slot is rendered only while it is focused (see `isNodeVisible` in `App.tsx`), and panel size changes are not persisted while any tool is focused, so the extra panel never pollutes the saved sizes.
- In focus mode a `FocusList` sits left of the focused slot, listing every visible tool and then the hidden ones. Both use `FOCUS_LIST_WIDTH`, which reads `--focus-list-width` from `index.css`. Under 640px the list only shows icons. On wider screens `use-focus-list.ts` collapses it to the same width. Pick tool icons with an open shape and no small details inside, because the collapsed list shows nothing else. The choice lives in `localStorage` and not in the layout state, because file tabs never save the layout and would forget it.
- **Icons have one size.** `--icon-size` in `index.css` sets it for everything with the `lucide` class, which lucide-react puts on every icon. Never give an icon a `size-*` class, a `strokeWidth` or an `[&_svg]` size: ESLint rejects all three. An SVG written by hand, such as the fold arrow in `json-folding.ts`, gets `class="lucide"` to join in. When a row of buttons gets wider, check that its labels still fit in a narrow tile.
- The gap between tools is `--grid-gap` in `index.css`. Each nested divider that meets another one renders a `data-junction` handle centered on the crossing. The library only resizes both ways where the boxes of two dividers overlap, so hovering a junction grows both boxes to `--junction-size` without moving the layout. The library also puts `overflow: hidden` inline on every panel, so grid panels carry `grid-panel` to undo that.
- Outside edit spaces mode a tool is dragged by its name bar only, so text inside a tool can still be selected. In edit spaces mode the whole tool is the handle.
- Moving the pointer into a tool, or focusing something in it, sends `RAISE_COMMAND`. It goes over the command bus so that only the slots re-render, not the tools. A tool stays raised when the pointer leaves the grid.
- ESC in edit spaces mode exits it. If spaces were moved, hidden or shown since entering, it asks first: keep changes, discard (restores the layout from when edit mode started) or keep editing. The "done" button always keeps changes.
- The palette has one "focus <tool>" command per tool, generated from the registry, plus "exit focus mode". Commands can carry a fixed `payload`, which is how those entries pass the tool id.

## Hotkeys aimed at a tool

`src/lib/tool-hover.ts` holds the commands that target one tool. `App.tsx` sends them with the tool id as the payload: the hovered tool, or the focused tool in focus mode. Each tool subscribes and ignores ids that are not its own.

- `⌘⇧+` and `⌘⇧-` send `FONT_COMMANDS`. `useFont` handles them.
- `⌘Z` and `⇧⌘Z` send `HISTORY_COMMANDS`, unless the user is typing in a field. Only md-builder handles them today.
- `⌘S` sends `SAVE_COMMAND`. Only md-builder handles it today. `App.tsx` always blocks the browser's "save page" dialog on the tools page, even when no tool saves.
- Use `hasModKey` and `MOD_KEY_LABEL` from `src/lib/utils.ts` for `⌘` on macOS and `ctrl` elsewhere.

## MD Builder document themes

- **Where they live.** The options are in `src/tools/md-builder/lib/document-appearance.ts`, their names in `MD_BUILDER_COPY.appearance`, and their looks in `src/tools/md-builder/document-themes.css`. To add a theme, add its id to `DOCUMENT_THEMES`, its name to the copy, and a `[data-md-theme="<id>"]` block. The dropdown and the command palette pick it up from there.
- **How a theme works.** A theme only sets `--doc-*` variables. Each color is a `light-dark()` pair, so one block covers both modes. `data-md-scheme` sets `color-scheme` on the document, which is how it can be light while the app is dark. Comment highlights keep `--primary` in every theme.
- **Saved once for all documents.** The key is `md-builder:appearance`, not a per-file key, because the look is a preference of the reader. Unknown saved values fall back to the default one by one.

## MD Builder document editor

The document is a CodeMirror 6 editor over the raw Markdown. Nothing converts Markdown to another format and back, so the file only changes where the user types.

- **Files.** `src/tools/md-builder/editor/` holds everything that needs no React. `structure.ts` reads the syntax tree and decides what each line is (heading, list item, code, table, blank gap) and which symbols are hidden for good. `preview.ts` hides inline symbols except around the cursor. `annotations.ts` draws comments, diffs and find matches. `commands.ts`, `lists.ts`, `table-commands.ts` and `input-rules.ts` are the keys and pastes. `document-editor.ts` puts them together: `documentModel` is the part that runs without a DOM, and the tests use it. `use-document-editor.ts` connects it to React.
- **One parser.** `markdown-parser.ts` configures `@lezer/markdown`. The editor, notes, contents list and find all use it, so they agree on what is a heading or a table.
- **The hook owns the text.** `viewRef` in `use-md-builder.ts` is the truth once a document was shown. Typing goes editor → `commitTyping` → `viewRef`. Agent changes and refreshes go `viewRef` → `syncText`, marked with `externalSync` so they are not reported back as typing and can't be undone. A new document raises `documentId`, which builds a new editor with an empty undo history.
- **Tables are one editor line.** `structure.ts` joins a table's source lines into one `.cm-line`, wraps rows in `<tr>` and cells in `<th>` and `<td>`, and hides the pipes. Rows must have the lowest decoration priority or they end up inside the cells. `guardTables` keeps edits from breaking a table: it escapes typed pipes, and deleting across cells only empties them.
- **The cursor can't enter hidden text.** `keepCursorReachable` moves it to the nearest visible spot. Test any new hidden symbol with the arrow keys and Backspace.
- **Clicks use `mouseup`.** Pressing the mouse moves the cursor, which redraws the line under it, and the browser then never sends `click`.
- **Positions on screen.** Use `topOf` from `geometry.ts` to find where a source position is. Only lines near the visible part are in the page, so don't look elements up with `querySelector`.
- **Vertical space is padding, never margin.** CodeMirror measures line heights without margins, and clicks land on the wrong line with them.
- **Tests.** `editor-fuzz.test.ts` runs random edits and checks that tables survive and undo restores the text. Run it after any change to a command.
- **Find.** `isKeyForTool` in `use-md-builder-commands.ts` decides when `⌘F` belongs to MD Builder. Otherwise, or with no document open, the browser's own find opens.

## MD Builder live mode

- **Transport.** The agent starts `@rawgrid/client-mcp` over stdio. MD Builder connects to it over `ws://127.0.0.1:47821–47850` and registers the tools in `LIVE_TOOLS` (`constants.ts`). `use-live-mode.ts` owns the connection. Scanning starts only after the user opens the live panel or has connected before, so a fresh visitor never gets Chrome's local network prompt. Once enabled, it connects on its own only when exactly one free session has `isAgentActive` (the server's `lastAgentCallAt` is set). Every agent process loads the MCP config, including Claude Code's `claude bg-spare` background processes, which have no terminal and never call rawgrid, so idle sessions are only connected by hand. The exception is the session the user last connected to (`md-builder:live-session`), which is reconnected after a reload even while idle. Connected is not the same as engaged: every connect resets `agentStatus`, and until the agent calls this connection, the UI shows "waiting for" with a hollow dot. `isAgentActive` only means the session has ever used rawgrid, so it drives auto-connect, not the live indicator. The server also reports `host` (from `ps` ancestry: background daemon, an app's terminal, or unknown), and the panel orders sessions with `orderSessions` and labels them with `sessionLabel`, `sessionHostLabel` and `timeSince`. `name` is the chat's own name, read on every hello from Claude Code's `~/.claude/sessions/<pid>.json` for the nearest parent process that has one (`chat-name.ts`). That file is not a documented format, so anything unexpected means `null` and the panel falls back to the agent's name.
- **Waking a chat.** An agent that ended its turn can't hear a comment, so the Claude Code plugin (`plugins/claude-code`, listed in `.claude-plugin/marketplace.json`) runs `hooks/wait.sh` in the background on `SessionStart` and after every `Stop`. The script finds the bridge its chat started and holds `GET /wait?pid=` open; when the bridge answers, it exits with code 2, which wakes the chat. `waker.ts` decides when: a comment the agent hasn't read (`attentionFrom` in `live-sync.ts`, unread means its seq is past `agentReadSeq`), after `WAKE_DELAY_MS`, once per comment. The wake text is fixed in `wake-prompt.ts` and the tab sends only numbers. Keep it that way, or a page could put text into someone's chat. Claude Code stops waking a chat after 8 wakes in a row without a tool call; answering a comment always calls one.
- **The rules come with the document.** `get_document` returns `guide` (`agentGuide` in `utils.ts`), so nobody pastes a long prompt. A chat that can be woken is told to end its turn, any other to loop on `wait_for_activity`. `session.waitingSince` changes each time the hook starts waiting, which is how MD Builder knows the turn ended (`followSession` in `use-md-builder.ts`).
- **Images.** The tab can't read the disk, so images go through the bridge (`packages/client-mcp/src/files.ts`), and only inside the agent's working folder. On connect and on every new document, `use-md-builder.ts` sends `locate` with the document's name and first line, and stores the answer as `documentPath`. When several files match, the bridge returns them as `candidates`, `add_image` answers `document_ambiguous` with the list, and the path the agent then passes as `documentPath` is remembered in `md-builder:document-paths` (keyed by name and first line) and sent as the `hint` on later lookups. `imageSources` lists the document's image links, `resolveImageSource` turns each into an absolute path next to the document, and `read-image` returns the bytes as base64, which become `blob:` URLs keyed by path. The editor gets the `source → url` map through `setImages` and shows alt text for anything missing. `add_image` stores `![alt](path relative to the document)` with spaces percent-encoded (`relativeImagePath`). Web images are never loaded, to keep "nothing leaves your machine" true. These messages need protocol version 2 (`canReadFiles`); against 0.1.x the tool answers `bridge_outdated`.
- **One writer.** Only MD Builder writes the `.md` file. Agent calls change the document through `applyAgentCall` in `live-sync.ts`, and each applied call is written to disk straight away (`queueDiskWrite`), unless the file changed on disk, in which case the usual "changed on disk" button shows.
- **Published and pending.** `syncRef` in `use-md-builder.ts` holds the published document (what the agent sees and the disk holds), the user's unsaved ops, and the activity log. While nothing is pending, `published` is `null` and means "same as the view". Comments and replies go through `commitUserOp` and typing through `commitTyping`, so every user edit is recorded as an op. Keystrokes that touch are merged into one `edit-text` op (`addPendingOp`). Agent changes apply to the published document, and the pending ops are replayed on top with `rebasePending`. Ops that no longer apply land in `droppedNotes` with a reason.
- **Live mode posts each change.** While connected, `commitUserOp` publishes every op right away and writes the file, so the agent hears about each comment as soon as it is posted. Typing waits until the user pauses for `typingPauseMs` (1 s), posts something else, or leaves the tab. `publish()` turns pending ops into user events in the log and wakes every `wait_for_activity` call. Ops made before connecting stay pending until `⌘S`, which publishes even without a file handle.
- **The user's typing wins.** An agent change that touches unpublished typing (`clashesWithTyping`) or the text of an open comment composer is rejected as `user_editing`, and the typing is published at once so the agent can read it. A change based on an older read is already rejected as `new_activity`.
- **Rules live in `live-sync.ts` and are pure.** Every rejection has a reason the agent can act on (`unknown_thread`, `thread_resolved`, `new_activity`, `not_found`, `ambiguous`, `overlaps_thread`, `contains_markup`, `crosses_block`, `empty_text`, `user_editing`). `live-sync.test.ts` includes an interleaving fuzz test; add a case there for any new rule.
- **Thread ids** are `t<id>` and stay unique within a session. A refresh numbers the reloaded threads after the current `nextId`, so an agent holding an old id gets `unknown_thread` instead of hitting a different thread.
- **New-note styling must not mix the two user colors.** Primary and secondary can be any combination, so the highlight dims every non-new note in the sidebar while anything is new (`text-muted-foreground`), fills the reply marker, flashes a foreground wash once (`md-arrive`) and shows a dot mixed from primary and a fixed red (`md-unread-dot`). No backgrounds built from secondary.
- **New notes.** Keys come from `noteKeyFor` (quote, first note, note index), not from thread ids, so they survive a page reload. A refresh replaces the set with `addedNoteKeys(before, after)`. In live mode the first agent reply or comment after a save replaces the set, and later ones in the same round add to it. A user reply (`addReply`) removes every key of that thread (`threadNoteKeys`) once the reply is committed; "mark read" stays for threads read without replying.
- **Session ids in the live panel.** Each session row and the connected card show `session.id`, the 8-character id the server puts in its MCP instructions ("connect to session e4489351"). Keep it visible: it's how the user matches the agent's request to a row. Keep it off the name's line: next to the name it left room for only four letters.
- **Agent notes** are stored with an `agent:` prefix, which `authorOf` reads back as the author.
- **Note times live in the note.** A note may end with `<!--rg:<ISO time>-->`. `splitNoteTime` reads it, `withNoteTime` writes it, and agent text has any marker stripped before MD Builder adds its own. Display and edit always use the split text. Notes render through `renderMarkdown` as `.md-doc.md-note`. Only notes use it: the document itself is a CodeMirror editor.
- **`renderMarkdown` refuses unsafe link targets.** `javascript:`, `vbscript:` and `data:` links (ignoring case and control characters) render as their text. Keep it that way: notes from agents go through the same renderer.
- **Only the user resolves threads.** The agent has `apply_change` (rewrite a thread's quoted text, thread stays open) but no resolve tool, and the brief and the live guide say so. Resolving is the user op `resolve`; reopening is `restore`, placed with `reopenRange`. Resolved threads are kept per document name in the `md-builder:resolved` tool state and shown in the sidebar's resolved tab.
- **Reloads change seq and ids.** Each page load starts `seq` at `Date.now()` (`firstSeq`). A `wait_for_activity` with an older `sinceSeq` returns `reloaded: true`, and an `apply_change` with an older `baseSeq` is rejected as `stale_seq`, so the agent re-reads thread ids instead of writing to the wrong thread.
- **Connecting publishes.** `useLiveMode` calls `onConnected`, which publishes unsaved ops so the agent's view matches the user's, and marks every thread whose last note is the user's as waiting for an answer (`unansweredThreadSeqs`).
- **Placeholder replies.** `publish()` records each thread the user commented, replied or edited in (`pendingReplySeqs`, thread id → event seq) while live. The thread renders a `PendingAgentNote` in the slot keyed `notes.length`, which is exactly the key the agent's real reply will get, so React reuses the element and only the text changes. Entries clear when the agent replies there, when the user resolves the thread, or when the agent calls `wait_for_activity` with a `sinceSeq` past that event. The placeholder's entrance waits `PENDING_REPLY_DELAY_S`.
- **The server's tool list is stable.** `advertise()` only announces a change when a tab registers a different set of tools, and the last set stays listed while the tab is away. Removing tools during a reload made agents conclude MD Builder was gone and stop.
- **Engaged decays.** `handleAgentCall` counts calls in flight; when none are left, `isAgentAway` turns on after `agentAwayMs` (2 minutes), and the UI goes back to "waiting for" with an "isn't listening" hint. A chat that starts waiting to be woken clears that timer.
- **Agent status** comes from the calls themselves: `wait_for_activity` shows "waiting", other calls show "thinking", and `set_status` shows the agent's own words. It never sees the model's reasoning; MCP only sees tool calls.
- **Discovery uses `fetch`, not WebSockets.** Chrome lets only one WebSocket per host be connecting at a time, and refused ports take seconds, so scanning the ports with sockets timed out. The server answers `GET /hello` for allowed origins; the tab probes with a `no-cors` fetch, then `/hello`, and falls back to a socket greeting for 0.1.0 servers.
- **Diff view.** The `--diff-*` colors are `light-dark()` pairs, so they follow a document theme that is light inside a dark app. Every change to the document text, from an agent call (`applyAgentChange`) or a refresh from disk (`loadDocument` with `isRefresh`), goes through `useSourceDiff`. `sourceDiff` in `source-diff.ts` runs `presentableDiff` from `@codemirror/merge` on the clean source, so comment notes never count as changes. The flash covers only the latest change. The last diff covers the agent's whole turn: it starts at the first change after the agent was waiting and ends when the agent waits again: at its next `wait_for_activity`, or, for a chat that wakes on its own and never calls it, when `waitingSince` changes (`showAgentWaiting`). Both paths must call `endTurn`. A refresh is a turn of its own. Opening or closing a document clears both.
- **Diff marks are editor decorations; attributes switch them on.** `annotations.ts` turns `DiffMarks` into `md-diff-ins` (last diff) and `md-diff-new` (flash) marks. Removed text is a `<del class="md-diff-del">` widget and a flash removal an empty `md-diff-cut` widget. Nothing shows until the article has `data-diff-flash` or `data-diff-show`, and ending a flash only removes that attribute.
- **Changed blocks.** `document-editor.css` tints a line or table row that contains a diff mark with `:has()`: light green for the block, darker green for the exact change. On commented text the darker green is mixed with the comment fill, so the comment color comes back smoothly as the flash fades.
- **apply_change can span blocks.** The replacement may contain blank lines. The thread is then re-anchored to the first block of the replacement (`firstBlockRange`), because a CriticMarkup highlight must stay inside one block or it won't parse back.
- **Flash timing.** One CSS animation on a registered `--md-diff-strength` property holds for the first half and fades over the second half. Its length comes from `diffFlashMs` (5 s) through the `--md-diff-flash-duration` variable, and a timer of the same length removes the attribute, because animation events don't fire in hidden tabs. A change that arrives while the page is hidden waits for `visibilitychange`, then flashes everything since the page was hidden. `DiffTicks` marks each change at the right edge of the document and fades with the flash.
- **Comment animations** use `motion` (`motion/react`) with `COMMENT_MOTION` from `constants.ts` (circOut, 0.175s). `COMMENT_SCROLL_DELAY_MS` waits for it before auto-scrolling, so change both together. Lists render inside `AnimatePresence initial={false}` so nothing animates on first render or tab switch.

## Differ

- **One copy of `@codemirror/view`.** `@codemirror/merge` brought its own newer `@codemirror/view`, and tsc failed with "separate declarations of a private property". Two copies also break CodeMirror at runtime. After adding or upgrading any `@codemirror/*` package, run `yarn dedupe '@codemirror/*'` and check that `node_modules/@codemirror/*/node_modules` doesn't exist.
- **Outside text vs. typing.** The hook owns both texts. `MergeEditor` replaces a document only when the prop differs from the editor, and tags that change with `externalSync`, so it never comes back through `onSideChange`. Otherwise a swap or a JSON format would echo back and clear the side's error.
- **JSON mode formats on purpose, not while typing.** It formats when you turn it on, when you paste (`input.paste`) and when you drop a file. Each format is a separate history step, so ctrl+z first undoes the formatting, then the paste.
- **Ignore whitespace is a `diffConfig.override`.** `createWhitespaceBlindDiff` diffs with spaces and tabs removed (newlines kept) and maps the positions back to the original text. `MergeView.reconfigure` stores a new `diffConfig` but doesn't recompute chunks, so the merge view is rebuilt when the toggle changes.
- **Collapse is computed once.** The package builds collapsed ranges only when the field is set up, so `MergeEditor` sets the collapse again after any change that replaces a whole document (paste over everything, drop, swap, clear, JSON format). Typing doesn't refold, which would hide lines next to the cursor.
- **Drops are caught in the capture phase** on each `.cm-mergeViewEditor`. CodeMirror's own drop handler would insert the file's text at the drop point instead of replacing the document.
- **No newline at the end of the file.** When neither side ends with a newline, appending lines marks the old last line as changed on both sides, like git does. The sample texts end with a newline so the first view is clean.

## Command palette

`COMMANDS` is built from `COMMAND_ACTIONS` (id, command, payload) and `COMMAND_COPY` (label, group, param) in `src/copy/command-palette.ts`. An action whose id has no copy fails the type-check. `rankCommands` in `command-search.ts` scores each whitespace token against group words and label words: whole word beats prefix, group beats label, substring and single-word fuzzy subsequence come last, and earlier tokens weigh more. "md play" therefore lists the MD Builder commands before timer play. Tokens under three characters never fuzzy-match. `toolForCommand` maps a command prefix to a tool id for the focus rule, so a new tool's command prefix must be added to `TOOL_BY_COMMAND_PREFIX`.

## Blueprint for a new tool

1. Create `src/tools/<id>/<id>.tsx` exporting `<Pascal>Tool`. Components only render. Put small private subcomponents below the main export in the same file.
2. Create `src/tools/<id>/lib/`:
   - `constants.ts`: a config interface plus an `UPPER_SNAKE` config object, option lists and defaults. Text goes in `src/copy/<id>.ts`, not here.
   - `use-<id>.ts`: all state, effects and persistence. Returns `{ state, ...handlers }` with `state` typed as `<Pascal>State`.
   - `use-<id>-commands.ts`: `use<Pascal>WithCommands()` wraps the base hook and subscribes to command-bus strings in an effect with no dependency array, returning the unsubscribe functions.
   - `utils.ts`: pure functions. This is what gets unit tests.
3. Import the commands hook into the component under the base name: `import { useXWithCommands as useX } from "@/tools/x/lib/use-x-commands"`.
4. Register it in `src/lib/tool-registry.tsx`: extend `ToolId`, import the component, add the name, summary and optional `help` to `TOOL_COPY` in `src/copy/tools.ts`, and add `{ ...TOOL_COPY["<id>"], icon, component }` with a lucide icon. The one summary is used by the top bar hover hint, the help popover and the landing page.
5. Add the id to `DEFAULT_TOOLS_BY_SLOT` and a `{ kind: "slot", slot: N, size, minSize }` node in `GRID_TREE`. Add `N` to `DEFAULT_HIDDEN_SLOTS` to hide it by default.
6. Add the labels to `COMMAND_COPY` in `src/copy/command-palette.ts` and the matching entries to `COMMAND_ACTIONS` in `command-palette.tsx`. Ids are `<id>-<action>`, command strings are `<id>:<action>`.
7. Add the id and the same lucide icon to `TOOLS` in `src/pages/landing.tsx`, and a row to the README table.
8. The tool fills a panel. Its root is `flex h-full w-full flex-col`, usually with `overflow-hidden`. The header bar is `h-8 border-b border-border px-1 gap-1` with `data-overflow-tooltip`, ending with `FontSizeButtons` in an `ml-auto` span. Do not repeat the tool's name or help there; `ToolHeader` shows both. Meta labels are `font-mono text-10 text-muted-foreground`. Error strips are `bg-destructive/10 text-destructive`.
9. Report a short live value with `useReportToolStatus("<id>", status)` in the commands hook, or `null` when there is nothing to show. It appears in the focus list, so keep it under about 12 characters.

### UI copy

All text a user can see or hear from a screen reader lives in `src/copy/`, one file per area or tool. Components read it from there and never type text inline.

- **Sentence case** for everything: `Copy key`, `Edit spaces`, `Toggle JSON mode`. Tool names are Title Case: `JSON Prettify`, `MD Builder`.
- Spell names the way their owners do: JSON, JWT, URL, Base64, UTF-8, RGB, OKLCH, Markdown, CriticMarkup, GitHub, YouTube, Claude Code. The product is `Rawgrid`, from `BRAND_COPY.name`. The npm package, the MCP server name and the storage keys stay `rawgrid`, because they are identifiers.
- Full sentences end with a period. Labels, hints and other fragments do not. Use `…`, not three dots.
- Text used by more than one area goes in `common.ts` or `brand.ts`. A tool's own text goes in its own file.
- Text with a value in it is a function: `noteCount: (count: number) => ...`. Do not join pieces of text in a component.
- Do not change case at runtime with `toLowerCase()` or `toUpperCase()`. Write the text the way it should show.
- Text for agents (prompts, guides, rejection messages) is in `md-builder-agent.ts`. The `agent:` prefix in a saved note is part of the file format and stays lowercase; `noteForDisplay` shows it as `Agent:`.
- ESLint rejects text typed into `.tsx` files. `src/copy/copy.test.ts` checks every copy file for casing, and that the page title and `manifest.webmanifest` match `brand.ts`.

Style rules that apply everywhere:

- Never size text in raw pixels such as `text-[10px]`. Use the Tailwind sizes or `text-10`, `text-11` and `text-13`. Those tokens are multiplied by `--font-scale` in `index.css`; a raw pixel size ignores the user's font scale. A per-tool font size from `useFont` is already scaled.
- Tool header bars carry `data-overflow-tooltip`. To let a header label shrink, give the item `min-w-0 shrink` and put its text in a `truncate` span. Buttons are `shrink-0` by default. Cut-off text in the area then shows its full text in an instant tooltip.

- No code comments. Names carry the meaning.
- Named exports only. Files and folders are kebab-case. Imports use `@/` paths and are ordered React, third party, `@/components`, `@/copy`, `@/lib`, `@/tools`.
- `.tsx` files export only components. Hooks and constants live in `.ts` files, or Fast Refresh breaks.
- Never import `react-resizable-panels` directly. Use `@/components/ui/resizable`.
- Numeric sizes on `ResizablePanel` are pixels in v4. Always pass strings like `"50%"`.
- Give every `ResizablePanelGroup` an `id` if its sizes should ever be persisted.

## Gotchas

- **React 19 and `dangerouslySetInnerHTML`.** The prop is compared by object identity, so `{ __html: html }` created inline resets innerHTML on every render. That destroys the live selection and any classes you added to the DOM. Memoize the object on the string.
- **JSON folds and outside text.** `JsonEditor` replaces the whole document when its `value` prop changes, and CodeMirror drops every fold inside a replaced range. A foldable editor reads its folds as JSON paths before the replace and folds the same paths afterwards, so a reformat or a key sort keeps them. Paths use the raw key text, quotes included. CodeMirror's own `foldAll` only folds the outermost range, which hides the whole JSON, so "fold all" and `ctrl⌥[` use `foldEveryLevel` instead. Both read a full parse through `ensureSyntaxTree` with a 1 s limit and fall back to whatever is parsed.
- **Hidden tabs.** `requestAnimationFrame` and CSS animation events do not fire while a tab is hidden. Anything that must complete, such as removing a transient class, needs a timer fallback. The top bar hint exit uses a timeout for this reason.
- **The grid remounts tools.** Swapping, hiding, showing, and leaving `/tools` all unmount tool components. Pending writes are flushed by `useToolState`, but anything in plain `useState` is lost, and command-bus subscriptions of unmounted tools are gone, so dispatching to a hidden tool does nothing.
- **Hydration race.** A user can type or a command can arrive before IndexedDB answers. `useToolState` keeps the edit. If you build your own hydration, track whether the value was edited before applying stored data.
- **Empty values are values.** A stored empty string must round-trip as empty. Do not use `value || DEFAULT` in a deserializer unless empty should really mean default.
- **CriticMarkup must stay inside a block.** A comment range that crosses a paragraph boundary is not valid CriticMarkup and will not parse back.
- **Adjacent point comments merge.** `{==a==}{>>n1<<}{>>n2<<}` can only parse as one thread, so a point comment that starts exactly where the previous comment's notes end is ambiguous by the spec. The UI never creates one, since point comments only come from files. The fuzz test generator avoids it on purpose.
- **Comments in the sidebar are keyed by `data-c`.** The document highlights and the cards both carry it, and hovering or clicking either looks the comment up by it. Keep it on anything that represents a comment.
- **Custom theme CSS must beat the defaults without fighting the mode.** Colors are written under `html:not(.dark)` and `html.dark`, which outrank `:root` and `.dark` in `index.css` while staying mode-exclusive. A plain `:root` override would leak a light color into dark mode. Fonts go on `:root:root` through `--font-ui` and `--font-code`, which `--font-sans` and `--font-mono` point at.
- **The settings JSON is strict on purpose.** Unknown keys and bad values are listed with their path and nothing is applied. Missing keys mean the default. A new setting needs a key in `settings-json.ts`, a test, and, if it is a color or font, a path in `fieldForPath` so the editor shows a picker for it.
- **ESC is shared.** `isPageEscape` in `utils.ts` ignores ESC from inputs and from anything inside a dialog, so the focus mode and edit spaces handlers never fire under a modal. Base UI does not mark ESC as handled.
- **`cn()` drops font size tokens it does not know.** tailwind-merge reads `text-11` as a text color, so `cn("text-11 text-muted-foreground")` silently loses the size. Every custom `--text-*` token in `index.css` must also be listed under `theme.text` in `src/lib/utils.ts`.
- **Lint has pre-existing failures** in `tool-registry.tsx` (non-component export), `use-json-search.ts` (setState in effect) and three shadcn files. Do not fix them as a side effect of other work. Lint the files you touched.
- **The timer keeps keyboard focus on purpose.** Start, Pause and Resume are one button that never unmounts, and Reset moves focus to the minutes field. Swapping elements there drops focus to the page. Its keys live in `use-timer-keyboard.ts`, and its sizes come from the `timer` container in `index.css`.
- **Two timers for the timer tool.** The entered duration is tool state. The running countdown is app state so other tabs can follow it. Keep them separate.
- **File handles are structured-cloneable.** `FileSystemFileHandle` and `File` can be stored in `app-state` directly. Permission to read a stored handle must be re-requested after a reload.
- **The build base path is `/rawgrid-client/`.** Dev server URLs include it.
- **The repo root is a Yarn workspace root.** `packages/*` are workspaces. The app itself stays the root package, so `yarn dev`, `yarn build` and the Pages deploy are unchanged. Vitest runs `packages/*/src/**/*.test.ts` too.
- **The default dark background is in three places**: `.dark` in `index.css`, `DEFAULT_THEME_COLORS` in `custom-theme.ts` and `manifest.webmanifest`. To replace the background people saved in their browsers as well, raise `DARK_BACKGROUND_UPDATE.version`. Each browser then applies it once.
- **Tools paint on `--background`, not on a fixed color.** `.tool-tile` in `index.css` points `--background` at the resting or raised surface, both derived from the theme's background so custom colors keep working. Use `bg-background` or no background inside a tool, never a hard-coded gray. Header buttons with `variant="outline"` lose their border in the grid and get it back in focus mode; that rule relies on `data-variant` on `Button` and on `data-overflow-tooltip` on the header.
- **Grid panels need `min-w-0`.** react-resizable-panels wraps panel content in a flex item that grows to fit its content, so a wide toolbar pushes the whole tool past its space and the right edge is cut off. `App.tsx` passes `className="min-w-0"` to every grid panel.
- **zod 4 `discriminatedUnion` needs unique discriminator values.** Two `result` shapes under one `type` made every message fail to parse. The client-mcp protocol uses `z.union` for that reason.
- **Live tool calls must answer within 120 seconds**, the server's call timeout. `wait_for_activity` is capped at 50 seconds for that reason, and the agent is told to call it again.
