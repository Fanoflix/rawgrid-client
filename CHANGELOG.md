# Changelog

## 1.9.0

### MD Builder: edit the document

- You can type anywhere in the document. It stays styled as you write, and the Markdown symbols, such as `##` or `**`, only show where your cursor is. Your file only changes where you type.
- Tables look like tables while you edit them. `Tab` and `⇧Tab` move between cells, `Enter` goes to the cell below, and `Tab` in the last cell adds a row. The `⋯` button on the current cell adds, moves and deletes rows and columns, sets the alignment, and deletes the table. Cells copied from Google Sheets or Excel paste into the table, or become a new one.
- Lists and quotes continue when you press `Enter` and end when you press it on an empty line. `Tab` and `⇧Tab` change the level of a list item, and numbered lists renumber themselves. Checkboxes can be ticked with a click.
- Links show only their text until your cursor is in them, and `⌘`-click opens them. Pasting an address over selected text turns it into a link. An image shows below its own line while you edit that line.
- `⌘B`, `⌘I`, `⌘E` and `⌘⇧X` make text bold, italic, code or struck through (`Ctrl` elsewhere). While you type in the document, `⌘B` no longer collapses the list of tools; anywhere else it still does. `⌘Z` and `⇧⌘Z` undo and redo your edits, never your agent's.
- In live mode your agent sees what you typed about a second after you stop. If you both change the same words, yours stay, and the agent is told to read them first.

### MD Builder: find your way around

- A list of the document's titles sits on the left, with sub titles indented. It follows you as you scroll, and clicking a title jumps to it. The box at the top searches the titles.
- `⌘F` (`Ctrl+F` elsewhere) finds text in the whole document and highlights every match. `Enter` goes to the next one and `⇧Enter` to the previous one. It finds words that have bold or a line break in the middle, too.

### MD Builder: comments

- Your messages are in bubbles on the right and your agent's are plain text on the left, so it is clear who said what.
- Regular text in comments is slightly lighter, so titles and bold text stand out.
- Every open thread ends with a reply box, which replaces the Reply button.
- Clicking a comment's text in the document opens its thread and puts your cursor there.

### Fixes

- A file with Windows line endings keeps them when you save.
- Comments on a document show Markdown the same way the document does.

## 1.8.1

### UX

- Every icon in Rawgrid is now the same size, 18px with 1.5px lines. Before, they ranged from 9px to 16px depending on where they were, so the settings, GitHub, pencil, expand, Live, Save and Copy icons all looked faint and mismatched. In a narrow MD Builder tile, button labels hide a little earlier to make room.
- Every tool has a simpler icon where the old one was too detailed to read when small. Unix Timestamp is a calendar, Timer a stopwatch, Color Picker a droplet, JSON Search a magnifier, Base64 two arrows, Stacked Textareas two boxes, MD Builder an empty speech bubble, and JWT Decoder a plainer key. The landing page uses the same ones, and the GitHub icon now matches the rest instead of being a separate image.

## 1.8.0

### UX

- The list of tools in focus mode can be collapsed to a narrow strip of icons, which gives the focused tool the rest of the width. Click the button at the top of the list, press `⌘B` (`Ctrl+B` elsewhere), or run "Toggle focus mode sidebar" from the command palette. Hovering an icon shows the tool's name and live value. Your choice is remembered, including in tabs opened for a single file.

### Fixes

- The live panel shows full chat names. A name has its own line now, instead of sharing it with the session ID and "Answers on its own", which cut it to a few letters. Folder paths are shown in full too, with your home folder as `~`, so `~/repos/shop-api` and `~/repos/shop-web` no longer look the same.

## 1.7.0

### MD Builder: diff view

- When your agent changes the document, or you reload it from disk, the change lights up for five seconds: full strength for two and a half seconds, then fading out over the rest. Each changed paragraph, list item, heading or table row gets a light green background, and the exact words that changed get a darker green, including inside commented text. A thin red mark shows where text was removed. Ticks on the right edge show where each change is, even off screen, and clicking one scrolls to it.
- If the change lands while you're on another tab, the flash waits until you come back.
- Your agent can now apply a comment's change that spans several paragraphs, lists or tables, for example splitting a commented table in two with a line of text between them. Before, MD Builder rejected it with "A comment can only cover text within one line". The thread stays open on the first paragraph, list or table of the new text.
- The new diff button in the header shows the agent's last turn: every change since it last waited for you, with removed text struck through in red. It stays on until you click it again. A reload from disk counts as one turn. The command palette has "Toggle last diff" too.

### MD Builder

- Replying to a thread marks its new notes as read. "Mark read" is still there for threads you read without replying.
- The live panel shows each agent session's ID next to its name, for example `e4489351`. It's the same ID your agent gives when it asks you to connect, so you can tell which session to pick.
- In a narrow tile, the "1 new" button no longer covers the Comments tab, and the save button shows only its icon while an agent is connected.

### JSON Prettify: folding

- Both panes can fold. Hover a pane and click the arrow beside a `{` or `[` to fold it. A folded object or array shows how many keys or items it holds, for example `{ 4 keys }`, and clicking that opens it again.
- The fold all button in each pane header folds every level, so opening one object shows its keys with everything below them still folded. That's the quickest way to find a property in a huge JSON when you don't know its exact key. The unfold all button opens everything.
- Folds stay where they were when the pane is rebuilt, for example after you edit the other pane, change the indent or sort the keys.
- Keyboard: `⌘⌥[` and `⌘⌥]` fold and unfold at the cursor (`Ctrl⇧[` and `Ctrl⇧]` elsewhere). `Ctrl⌥[` folds every level and `Ctrl⌥]` unfolds everything.

## 1.6.0

### UX

- The dark background is now `#121212`. A dark background you picked before is replaced with it once, the first time you open this version. You can pick your own again in the settings. Your other colors, fonts and layout stay as they are.
- The grid has depth. Tools sit on a darker page with thin gaps between them. The one under your cursor, or the one you are typing in, lifts up with a brighter surface and a shadow, and the others settle back slightly. The change is instant.
- Every tool has a name bar with its icon, name, help and a focus button. Drag a tool by its bar to swap it with another one, without turning on "Edit spaces".
- Focus mode lists the other tools on the left instead of in tabs along the top. Each one shows a live value, such as the time left on the timer, "3 comments" or "+5 −4". Hidden tools are in the list too.
- Where two gaps meet, you can drag in both directions at once. The spot is centered on the crossing, is 24px wide, and shows a red cross when you hover over it.
- In focus mode, MD Builder shows the document in a centered column with larger text.
- MD Builder has document themes. The new Theme dropdown offers ten looks (Simple, Rawgrid, GitHub, LaTeX, Writ, Sakura, Water, Modest, Almond and Retro), four page widths, and light or dark colors for the document alone. Documents now open in Simple; pick Rawgrid to get the previous look back. Your choice is saved for every document, and only changes how the document looks here, not the file.
- Toolbar buttons are quieter. They have no borders until you use the tool, and MD Builder's Copy and Upload buttons turn into icons when the tool is narrow.
- The timer is rebuilt. The time is one large display that grows with the space, followed by the presets and one wide Start button. While it runs you see when it ends and can add 1 or 5 minutes.
- The timer works from the keyboard. Tab goes through every control in order and always shows where you are. Type two digits to move to the next field, use the arrow keys to change a value, or paste a time such as `25:00`. Enter or Space starts and pauses, `R` resets, and `+` adds a minute.
- The top row of the default layout is a little taller, so Unix Timestamp and Timer fit on a laptop screen. Layouts you have already changed stay as they are.

### Fixes

- Starting the timer from the keyboard no longer loses your place on the page.
- Focus mode no longer covers the top bar when you resize the window after resetting the layout.

## 1.5.1

### Text and capitalization

- The whole app now uses normal capitalization. Buttons, hints, menus and messages start with a capital letter, and names are spelled properly: JSON, Base64, Markdown, GitHub. The product name shows as Rawgrid.
- Each tool has one description, shown the same way in the top bar, its help popover and the landing page. Each used to have its own.
- Shorter labels: "Add text area" is now "Add note", and "upload md" is now "Upload".
- The Format and Indent menus show the name of the picked option, such as "2 spaces".

### Fixes

- A tool's right edge is no longer cut off when its toolbar is wider than its space. This hid buttons in Stacked Textareas on smaller screens.
- The landing page's top bar fits on phones. Its theme button was cut off on screens narrower than 390px.

### Development

- `yarn dev` now serves the app at `http://rawgrid.localhost:3500/rawgrid-client/`. Live mode on that address needs `@rawgrid/client-mcp` 0.4.1.

## 1.5.0

### MD Builder live mode

- No more pasting a prompt. Install the new rawgrid plugin for your agent once, and a chat wakes up by itself when you comment on its document. Pick the chat, write a comment, and the answer comes back in the thread. Each answer ends the chat's turn, so you can still type in it between comments.
- Comments that were already waiting for an answer get one as soon as you connect.
- The live panel closes once you pick a chat that answers on its own. Those chats are listed first, and chats in use by another tab are listed last.
- Agents without the plugin need one short sentence instead of the long prompt. The rules for answering comments now come with the document.
- The live panel is at most 75% of the screen high and scrolls. The setup steps are folded away once a chat is found.
- Waking a chat needs `@rawgrid/client-mcp` 0.4.0.

### Settings

- Pick a background color for light and dark mode. Panels, popovers, borders and text follow it, so everything stays readable. It's in the settings JSON too, as `background`.

## 1.4.0

### Open markdown files from your computer

- Install rawgrid from Chrome's address bar and it can be the app that opens your `.md` files. Double-click a file in Finder and it opens in md builder, in its own tab named after the file.
- The tab opens on the list of your agent's chats, so you pick which one works on that file. Connecting asks once for permission to save, and after that every comment and edit goes straight into the file.
- Each file keeps its own comments, chat and "new" marks. Reloading a tab brings back the same file, and a tab you left with unsaved comments still has them. After you restart Chrome, the first click in a file's tab asks for access to the file again. Choose "allow on every visit" to stop that.
- To open files as normal tabs instead of separate windows, go to `chrome://apps`, right-click rawgrid and untick "Open in window".

### MD Builder live mode

- The live panel shows each chat's own name, when the agent gives it one, instead of the same agent name on every row. Needs `@rawgrid/client-mcp` 0.3.0.
- Up to 30 agent sessions can use rawgrid at once, up from 10. Past 10, new chats used to start without rawgrid. Also needs 0.3.0.

## 1.3.0

### New tool

- **Differ** compares two texts side by side. Changed lines get a red or green background, and the changed words inside them are highlighted. Both sides stay editable, and the diff updates as you type.
- `json` formats both sides with sorted keys and 2-space indent, so key order and spacing stop showing up as changes. While it's on, a pasted or dropped file is formatted too. A side that isn't valid JSON keeps its text and shows the parse error under it.
- `ignore whitespace` ignores spaces and tabs, so indentation, inner spacing and trailing spaces don't count as changes. Added and removed lines still do.
- `collapse` folds long runs of matching lines and keeps 3 lines of context around each change. Click a fold to open it.
- Drop a file on either side to load it. Files over 10 MB and binary files are refused with a message.
- The header shows lines added and removed, the number of changes, and up and down buttons to jump between them. While the cursor is inside a change, the count reads like `2/5`.
- The command palette gets differ commands: set either side, swap, clear, next and previous change, and the three toggles.

### UX

- Differ is visible by default in the top row. YouTube Player is now hidden by default; show it again from edit spaces. Saved layouts keep their current tools.

### For contributors

- Differ is built on `@codemirror/merge`. It brought its own newer copy of `@codemirror/view`, which breaks CodeMirror, so the lockfile now holds a single deduped copy. After adding or upgrading any `@codemirror/*` package, run `yarn dedupe '@codemirror/*'`. `AGENTS.md` has a Differ section with the other gotchas.

## 1.2.6

### UX

- The landing page opens with the rawgrid launch video in place of the hero screenshot. It plays muted on a loop, and a speaker button in its top-right corner turns the sound on.
- In light mode the video sits on a stage: a fading grid behind it, a soft red glow under it, crop marks at its corners and a drop shadow.
- The README shows a looping preview of the launch video at the top, and its link now opens the landing page instead of the toolbox.

## 1.2.5

### UX

- NEW marks stay until you clear them. A "mark read" button appears to the right of NEW when you hover a note, and it clears that note's mark and the "new" count with it. md builder no longer clears NEW marks on its own, so an agent answering one thread no longer wipes the marks on threads you haven't read yet.
- The copy buttons in the live panel are now icons inside the top-right corner of each code block. Clicking one turns it into a green tick, so the button no longer changes width between "copy" and "copied".
- The reply marker sits centered on the first line of its note at any font size, and lights up together with the note you hover.

### Fixes

- A wide code block in a note no longer stretches the comment list past its panel and cuts off every comment. The block scrolls on its own and long paths wrap.
- Single-line replies no longer show a short line under the reply marker.

## 1.2.4

### Upgrading

Images need `@rawgrid/client-mcp` 0.2.0 or later. 0.2.1 also searches big folders and lists every matching file when several share the document's name. In an agent session that was already open, run `/mcp`, pick **rawgrid** and choose **Reconnect**, or start a new session. With 0.1.x, md builder still works, and `add_image` tells the agent to reconnect.

### Features

- **Images in md builder.** The agent can add an image with the new `add_image` tool. It passes the image's path and a line to put it after, and md builder writes `![alt](images/meme.png)` on its own line, relative to the document, so the file stays plain markdown that also renders on GitHub. The image must be inside the agent's project folder, so an image from elsewhere gets copied into the project first, for example into an `images` folder next to the document.
- md builder now shows images. While an agent is connected, the bridge reads the image files the document links to and the page displays them. They load again after a page reload. Without a connected agent, an image shows as its alt text, as before. Images on the web aren't loaded, so nothing leaves your machine.
- md builder finds the open document in the agent's project, by its name and first line. Hovering the file name then shows its full path, and `get_document` returns it as `path`.
- When several files in the project share the document's name and first line, as with a mirrored copy of a repo, `add_image` asks the agent to pass `documentPath`, and with 0.2.1 it lists the matches. `get_document` takes `documentPath` too, for a document that already has image links. md builder remembers that choice, so after a reload it still finds the document and shows its images. With 0.2.1 the search covers up to 200,000 entries, enough for a folder holding many repos.
- `add_image` refuses files that aren't images, files over 10 MB, and files outside the project, including symlinks that point out of it. Each refusal tells the agent what to do instead.

### Fixes

- Line breaks in comments and replies now show. A single newline used to render as a space, as it does in a markdown document, so a reply written in short lines ran together into one block. Notes now keep each line, like comments on GitHub. The document itself still follows normal markdown.
- Agent notes now read like the agent's chat replies. The tool descriptions, the live prompt and the copy-paste prompt tell the agent to write each note exactly as it would answer in chat: markdown with real line breaks, paragraphs, lists, bold and code blocks, and no signature. Before, nothing said notes were markdown, and agents squashed numbered lists into one paragraph and sometimes signed notes ("agent: Claude: …").

## 1.2.3

### UX

- The agent's status line in the md builder header, such as "claude-code · thinking…", now sits just left of the live button instead of after the file name, with a little space between them. What the agent is doing now reads next to the connection it comes from, and the file name keeps its room on the left. A long status is cut off before the header buttons are, and hovering it shows the full text.

## 1.2.2

### UX

- Hovering the file name in md builder shows where the document came from: opened from disk, uploaded or pasted. When an agent is connected it also shows the agent's project folder. An info icon after the name marks the tooltip. Browsers never share a file's folder, so the tooltip says the full path isn't known rather than guessing one.
- Every hover hint in the app is now a small tooltip that appears at once, replacing the browser's slow native ones. That covers reopen, resolve, next new note, note times, the live panel's idle and outdated labels, the timer buttons, the jwt decoder's confirm button and the json editor's copy buttons. Disabled buttons, such as reopen when the quoted text changed, still explain why.

### Fixes

- A comment on a long passage no longer floods the agent. `wait_for_activity` sends a quote longer than 600 characters as its first and last 300 characters plus `quoteLength`, so a thread on a whole 80,000-character document arrives as a small event instead of an 80 KB one. `get_document` still returns the full quote. The change is in the md builder tab, so it needs no new `@rawgrid/client-mcp`.

## 1.2.1

### Upgrading

The reload fix lives in `@rawgrid/client-mcp` 0.1.4, which is on npm. An agent session keeps the server it started with, so in a session that was already open run `/mcp`, pick **rawgrid** and choose **Reconnect**, or start a new session. Setups added with `@rawgrid/client-mcp@latest` pick up 0.1.4 on their own.

### UX

- The live panel has an optional step 4: an allow rule for rawgrid's tools in Claude Code (`mcp__rawgrid`), so long sessions never stop for a permission prompt or an auto-mode block.

### Fixes

- Reloading MD Builder no longer makes the agent stop. During a reload the agent briefly saw md builder's tools disappear and concluded it was disconnected. The tools now stay listed while the tab reloads (`@rawgrid/client-mcp` 0.1.4).
- The live button no longer stays "live" after the agent stops listening. If the agent has made no call for 2 minutes, the button goes back to "waiting for" with a hollow dot, and the header says the agent isn't listening and to ask it to carry on.
- The 1.2.0 changelog example about unsaved comments no longer mentions agents resolving threads.

## 1.2.0

### UX

- MD Builder live mode. Add `@rawgrid/client-mcp` to your agent once, click `live` in MD Builder, and connect to the agent's session. The agent can read the document, wait for your comments, reply, start threads, edit text and apply changes you agreed to. It can never resolve a thread. Its changes appear as they happen and are written to the file. Each comment, reply, edit or delete reaches the agent the moment you post it, and is written to the file, so there is nothing to save and the agent no longer has to watch the file. The live panel has copy-ready setup for Claude Code, Codex and Cursor, using `@rawgrid/client-mcp@latest` so agents always start the newest server, plus the prompt to give your agent.
- Unsaved comments survive agent changes. If the agent changes the document while you have unsaved comments, yours are kept on top of its changes. A comment that can no longer apply, for example a comment on text the agent just rewrote, is listed in a strip so you can copy it.
- The agent brief in the `⋯` menu names the open file and quotes its first line, so the agent can find the right file even though the browser never shares its folder. It also spells out the rules. The agent answers only threads whose last note is yours, applies a change only when you asked for it or agreed, never edits your notes, and never writes markup that breaks the file. While live mode is connected, the same menu item copies the live prompt instead.
- Only you resolve threads. Each comment card has a ✓ button. Resolved threads move to a "resolved" tab in the sidebar with their notes and when they were resolved, and "reopen" puts a thread back on its text while that text is still in the document.
- The agent's status shows in MD Builder's header while live: "thinking…", what it said it's working on, or "waiting for your next comment". While it works, the status slowly cycles orange, red, dark purple, red, orange.
- When you post, reply to or edit a comment while the agent is engaged, that thread shows the agent's reply-to-be half a second later: the same marker and text size as a real reply, reading "agent: thinking…" or the agent's own status, breathing in muted text. When the real reply arrives, it takes over the same slot and only the text changes. If the agent moves on without replying, the placeholder collapses.
- Comments and replies slide in from the top with a quick circOut ease (0.175s), and the sidebar scrolls to a new reply from the agent.
- The reply button sits at the bottom left of each thread.
- After you select text, the "comment" button shows its shortcut, `⌘↵` (`ctrl+↵` elsewhere), the same keys that post a comment. In the comment box, the buttons show their shortcuts (`esc` to cancel, `⌘↵` to post) instead of a hint line, and `esc` closes the box wherever focus is.
- Keyboard shortcut chips across the app (top bar, focus mode, command palette, md builder) share one style on the secondary color.
- The live panel's steps are: add rawgrid to your agent, connect, then copy the prompt. The prompt stays available after you connect.
- Connecting sends any comments you wrote before connecting, so the agent sees what you see.
- Connecting no longer looks like the agent is ready. Until the agent calls md builder over this connection, the live button reads "live · waiting for claude-code" with a hollow dot, and the panel and header tell you, in breathing orange text, to paste the prompt into your agent. Every connect starts in this state, so reconnecting to an agent that stopped listening no longer looks live; an agent that is still waiting turns it live within a second. Once it starts, the button turns red with a pulsing round dot.
- After a page reload, md builder reconnects to the session you connected to, even if its agent hasn't started yet.
- Live mode connects on its own only to an agent that has started using rawgrid. Every Claude process loads your MCP servers, including Claude Code's pre-warmed background sessions that have no terminal, and md builder used to connect to those. Now you can paste the prompt into your agent and md builder connects as soon as the agent's first call arrives. Sessions that haven't used rawgrid yet are listed as "idle" and can still be connected by hand. Each session also says where it runs (for example "vscodium terminal" or "background, no terminal") and when it started. Sessions already using rawgrid are listed first and background ones last, dimmed. A session running an older rawgrid server, which can't report where it runs, is labelled "older version".
- Reloading the page no longer stops the agent. Its waiting call holds for the tab to come back, and if md builder reloaded, the agent is told to read the document again before changing anything.
- Comment cards have a light secondary background (15%), and the quoted text on each card sits on a stronger secondary background (40%). Cards and notes have more space between them.
- Each reply starts with a dot-and-line marker. Replies longer than one line also get a line that runs down from the dot's center and fades out within 24px, in place of the dashed separators. The reply button uses the reply arrow, and comment cards brighten slightly on hover. Hovering a highlight in the document brightens its card in the sidebar the same way.
- Settings have a secondary color per mode, next to primary.
- New notes stand out without depending on your theme colors. While anything is new, every other note in the sidebar dims (hovering a card brings back its comment, and each reply comes back when you hover that reply), a new reply's marker dot is filled, a faint wash fades out over a second when it arrives, and a breathing "● NEW" label in a primary-and-red mix replaces the red bar. The "n new" button in the comments header explains itself on hover.
- Comments and replies render markdown (bold, lists, code, links, headings) at note size. The edit box still shows the raw text.
- Each comment and reply records when it was written, and hovering a note shows the time next to its edit and delete buttons. The time lives in the file, inside the note, as an HTML comment such as `<!--rg:2026-10-22T10:42:05Z-->`, so it can't drift from its note. CriticMarkup ignores it and markdown renderers hide it. md builder stamps your notes (an edit gets a new time) and the agent's live replies; the agent brief asks agents to stamp their own.
- New notes stay highlighted. After a refresh, the notes that were not there before are marked "new" until the next refresh. In live mode, each round of agent changes after you save replaces the highlights. The `n new` button in the comments header jumps between them.
- MD Builder has a save button in its header instead of in the `⋯` menu. It is highlighted while you have unsaved comments, and shows "saved" when the file is written.
- `⌘S` (`ctrl+S` elsewhere) saves MD Builder while your cursor is over it, or while it is the focused tool. On the tools page `⌘S` never opens the browser's "save page" dialog.
- Settings open as a popover under the cog instead of a modal. Nothing blurs the page, so you see each change as you make it. A 2px border and a shadow set it apart from the page.
- Settings are grouped under "fonts" and "theme" headings. Only the headings are bold; labels and notes use regular weight.

### Fixes

- Markdown links whose target is `javascript:`, `vbscript:` or `data:` now render as plain text instead of a clickable link, in the document and in notes.
- Copy buttons no longer change width when they switch to "copied", so nothing next to them moves.
- File names in MD Builder's reopen buttons show in mono, like code.
- MD Builder no longer cuts off the document under the comments sidebar. A long code block used to set the document's minimum width, so text ran under the sidebar. The document now wraps to the space it has, and wide code blocks scroll on their own.

## 1.1.0

### UX

- A settings button (cog) in the top bar opens a settings modal. The palette opens it too with "open settings"; ESC then takes you back to the palette. The light/dark toggle stays in the top bar and is in the modal too.
- Pick the primary color for light and dark mode separately, plus the ui font and the code font. Changes apply as you make them and survive reloads without a flash.
- "Edit in json" shows every setting as JSON. Colors have a swatch that opens a picker and fonts have a ▾ that opens the font list. Valid JSON applies as you type; unknown keys or bad values are listed and nothing is applied. Copy it to share a theme.
- ESC leaves edit spaces mode. If you changed the layout, it asks whether to keep or discard the changes.
- The font size slider scales every font in the app from 90% to 150% in 10% steps, like browser zoom but for text only. Each tool's own font size scales with it. The palette has "bigger text", "smaller text" and "reset text size".
- When a tool header label is cut off, hovering it shows the full text right away.

### Fixes

- MD Builder no longer treats comments as agent replies. A note that started with a short word and a colon, like "Questions:", turned blue and lost that word. Every comment now looks the same and shows its full text.

## 1.0.2

### UX

- `⌘⇧+` and `⌘⇧-` (`ctrl` on other systems) change the font size of the tool under your cursor instead of zooming the page. In focus mode they apply to the focused tool.
- The stacked textareas share one font size, so the hotkey and the buttons change every row together.

## 1.0.1

### Fixes

- Reloading the tools page right after a deploy could bring back the previous version for a few minutes. The page now skips the browser cache on that path.
- Adding a new tool no longer resets your layout. Your arrangement, hidden spaces and sizes stay, and the new tool takes the new space.

## 1.0.0

### New tools

**MD Builder.** Review a markdown file with comments an agent can read and answer.

- Open a local `.md` file (saves back to it on Chrome and Edge), upload a copy, drag it in, or paste.
- Select text and add a comment. Reply, edit and delete.
- Save writes the comments into the file as CriticMarkup: `{==text==}{>>comment<<}`.
- The tool tells you when the file changed on disk, so you can reload the agent's replies.
- Agent replies show in blue. The comment panel collapses into a minimap.
- One click copies a short brief that explains the format to an agent.

Idea by [@TheSalarKhan](https://github.com/TheSalarKhan). Thank you.

### UX

**Focus mode.** The big one.

- Click "focus mode" in the top bar, press `⌘⇧F`, or run "focus <tool>" from the palette.
- The tool under your cursor fills the grid. The others wait in a tab strip above it. Hidden tools sit at the end, washed out.
- Press `Escape`, click the button again, or run a palette command for another visible tool to get your layout back.
- Focus mode survives a reload.

**Command palette.**

- Results are ranked, not filtered. "md paste" finds paste markdown. "md play" lists the MD Builder commands before the timer.
- Small typos still match.

**Your data.**

- Everything is saved in one place: tool inputs, the layout, the size of every space, the running timer, the video you loaded, and font sizes.
- Old data moves over on first load.
- Clearing a field stays cleared after a reload.
- Edits made right after the page loads are no longer lost.
- The last edit before closing a tab is no longer lost.

**Fixes.**

- The tool name in the top bar slides out to the right instead of snapping away.
- Theme commands from the palette always work. The landing page loads in the right theme.
- Splits inside tools were read as pixels. They are percentages now.
- Hidden spaces no longer come back on their own.

### For contributors

- `AGENTS.md` explains the codebase, how data is saved, how to add a tool, and the gotchas.
- Tests run with `yarn test`. They include fuzz tests for the markdown renderer, the CriticMarkup round trip and the palette matcher.
