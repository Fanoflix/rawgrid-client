# Rawgrid

A browser-based developer toolbox with multiple utilities arranged in a resizable grid layout. All tools run entirely client-side with persistent state across sessions.

**[https://fanoflix.github.io/rawgrid-client/](https://fanoflix.github.io/rawgrid-client/)**

![Rawgrid launch](.github/assets/rawgrid-launch.webp)

## Tools

| Tool                  | Description                                                                                                                                             | Example Use Case                                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Unix Timestamp**    | Convert Unix timestamps to human-readable dates in GMT and local timezone. Supports date-string, ISO, and locale formats.                               | Paste `1516239022` from a server log and instantly see `Thu, Jan 18, 2018 12:30:22 PM` in your local timezone.                           |
| **JWT Decoder**       | Decode JSON Web Tokens into header, payload, and signature. Edit the decoded JSON and hit `Confirm edits` to rebuild the token.                         | Paste a JWT from an API response to inspect its claims, or change `exp` and rebuild the token for a local test.                          |
| **Color Picker**      | Pick a color and edit it as HEX, RGB, HSL, HWB, OKLCH, or OKLAB. Editing any value updates all the others.                                              | Paste an `oklch()` value from a design system and grab its HEX for an older stylesheet.                                                  |
| **Timer**             | Countdown timer with presets, a progress bar, full keyboard control, and a choice of alarm sounds (clacker, thock, clicky, button).                                            | Set a 25-minute timer to time-box a debugging session.                                                                                   |
| **Video Player**      | Play a local video file by dropping it in or browsing (mp4, webm, ogg, mov, mkv, avi). Hidden by default.                                               | Replay a screen recording of a bug while writing the reproduction steps.                                                                 |
| **YouTube Player**    | Embed and play YouTube videos by URL or video ID using privacy-enhanced mode. Hidden by default.                                                        | Keep a tutorial video playing in one panel while coding in another window.                                                               |
| **Stacked Textareas** | Any number of resizable, scrollable note areas with text transforms (capitalize, uppercase, lowercase) and adjustable font size.                        | Jot down quick notes, API keys, or scratch text while working across other tools.                                                        |
| **Base64**            | Encode text to Base64 and decode it back, with UTF-8 safe conversion and inline errors on invalid input.                                               | Paste a Base64 blob from a config file into the left box, hit `decode`, and read the plain text on the right.                            |
| **JSON Prettify**     | Format messy JSON with 2-space, 4-space, or tab indent. Minify, sort keys A-Z, and get line/column parse errors. Both panes are editable.                | Paste a one-line API response, read it indented, then hit `minify` to squash it back for a config file.                                  |
| **JSON Search**       | Search large JSON documents for specific fields with configurable context lines. Uses a Web Worker for files over 250KB.                                | Query `names, privileges [0,4]` against an Elasticsearch role mapping JSON to extract just the fields you need with surrounding context. |
| **MD Builder**        | Open a local Markdown file, edit it as styled text, and select text to leave threaded comments. Saving writes them into the file as CriticMarkup (`{==text==}{>>comment<<}`), and `Refresh` reloads the file after someone else edits it and highlights the notes that are new. In live mode your agent reads the document and answers each comment as soon as you post it. Idea by [@TheSalarKhan](https://github.com/TheSalarKhan), thank you. | Comment on a plan your coding agent wrote, save, ask the agent to reply or apply the comments, then hit `refresh` to read its answers in place. |
| **Differ**            | Compare two texts side by side with changed lines and words highlighted. JSON mode formats both sides with sorted keys, ignore whitespace skips spaces and tabs, collapse folds matching lines. Drop a file on either side to load it. | Paste two API responses, turn on `json`, and see only the fields that actually changed. |

## UX Features

- **Resizable grid**: drag the gaps between tools to resize them.
- **Depth**: the tool under your cursor, or the one you are typing in, lifts off the page with a brighter surface and a shadow. The others settle back.
- **Name bars**: every tool has a bar with its name, a help button and a button that opens it in focus mode. Drag a tool by its bar to swap it with another, without turning on `Edit spaces`.
- **Edit spaces**: click `Edit spaces` to rearrange the grid. Tools fade and the top bar turns red so edit mode is hard to miss.
  - **Drag to move**: drag any space onto another to swap them. The drag preview snaps to the target space's size.
  - **Hide spaces**: hide any space and the spaces around it grow to fill the room. Bring them back one at a time from the hidden spaces menu, or hit `Reset` for the default layout.
- **JSON editors**: the JWT Decoder, JSON Prettify, and JSON Search use a code editor with syntax highlighting (One Dark Pro, One Light in light mode), bracket colors by depth, and indentation that follows the JSON structure.
- **Command palette**: press `Ctrl/Cmd + K` to run actions across tools, such as starting the timer, loading JSON, decoding a token, switching theme, or toggling edit mode. Results are ranked, so `md paste` finds the Markdown paste command and `md play` lists the MD Builder commands before the timer.
- **Focus mode**: click `Focus mode` in the top bar, press `⌘⇧F`, or click the expand button in a tool's name bar to give that tool the whole page. The other tools wait in a list on the left with a live value next to each name, such as the time left on the timer or the number of comments. Press `⌘B` (`Ctrl+B` elsewhere) or click the button at the top of the list to collapse it to icons. Press `Escape`, click `Exit focus`, or run a palette command for another visible tool to get the layout back. Focus survives a reload.
- **Hover hints**: hovering a tool shows its name and description in the top bar.
- **Font hotkeys**: `⌘⇧+` and `⌘⇧-` (`Ctrl` elsewhere) change the font size of the tool under your cursor instead of zooming the page.
- **Font size**: scale every font from 90% to 150% from the settings button in the top bar or the command palette. Each tool's own font size scales with it.
- **Light and dark themes**: switch from the settings button in the top bar or the command palette.
- **Custom theme**: pick the primary color per mode and the UI and code fonts in settings, or edit everything as JSON and copy it to share.
- **Persistent state**: tool inputs, layout, hidden spaces, theme, font size, and the chosen alarm sound are saved in the browser and restored on reload.
- **Copy buttons**: hover an output to copy it.
- **Open `.md` files from your computer**: install Rawgrid from Chrome's address bar, then set it as the default app for `.md` files (in Finder: Get Info, Open with, Change All). Each file opens in its own MD Builder tab, ready to connect to an agent chat.
- **MD Builder live mode**: pick one of your agent's chats under `Live` and it answers each comment as you post it. In Claude Code, install the plugin once with `/plugin install rawgrid --marketplace Fanoflix/rawgrid-client` and restart your chats. A chat then wakes up when you comment, with nothing to paste. For Codex, Cursor and others, see [packages/client-mcp](packages/client-mcp/README.md).
- **Resolve and reopen**: only you resolve threads (✓ on each card). Resolved threads move to the "Resolved" tab, and "Reopen" puts one back while its text is still in the document. Agents can apply agreed changes but never resolve.
- **New notes**: after a refresh, or a round of agent replies in live mode, the notes that are new stay highlighted until the next one. The "3 new" button in the comments header jumps between them.
- **Edit Markdown as you read it**: click anywhere in an MD Builder document and type. Symbols like `##` and `**` only show where your cursor is, and tables stay tables: `Tab` moves between cells, the `⋯` button adds, moves and deletes rows and columns, and cells paste in from Google Sheets or Excel. If you and your agent change the same words, yours stay.
- **Find and contents**: `⌘F` (`Ctrl+F` elsewhere) highlights every match in the MD Builder document, with `Enter` and `⇧Enter` to step through them. The contents list on the left shows the document's titles, follows your scroll position, and has its own search box.
- **MD Builder themes**: pick one of ten document looks, such as GitHub, LaTeX or Retro, from the `Theme` dropdown. The same menu sets the page width and lets the document be light or dark on its own. You can also type `theme` in the command palette.
- **See what your agent changed**: a change from your agent, or from reloading the file, flashes green in MD Builder for five seconds. The diff button (`±`) shows everything from the agent's last turn, with removed text struck through.
- **Fold JSON**: click the arrow beside a `{` or `[` in JSON Prettify, or use the fold all button to see only the top-level keys.
- **Save hotkey**: `⌘S` (`Ctrl+S` elsewhere) saves MD Builder while your cursor is over it or it is the focused tool.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- npm, yarn, or pnpm

### Installation

```bash
git clone https://github.com/Fanoflix/rawgrid-client.git
cd rawgrid-client
npm install
```

### Development

```bash
npm run dev
```

Open `http://rawgrid.localhost:3500/rawgrid-client/`. Browsers send every `.localhost` name to your own computer, so there is nothing to set up.

### Build

```bash
npm run build
npm run preview
```

## Tech Stack

- **React 19** with TypeScript
- **Vite** for builds and HMR
- **Tailwind CSS 4** with OKLCH color theming
- **shadcn/ui** components
- **react-resizable-panels** for the grid layout
- **dnd-kit** for dragging spaces
- **CodeMirror 6** for the JSON editors
- **IndexedDB** (via `idb`) for persistent tool state
- **@rawgrid/client-mcp** (`packages/client-mcp`): a small MCP server that connects a local agent to the MD Builder tab

## Contributing

Contributions are welcome! Feel free to open an issue or submit a pull request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/my-feature`)
3. Commit your changes (`git commit -m 'Add my feature'`)
4. Push to the branch (`git push origin feature/my-feature`)
5. Open a Pull Request

## License

This project is open source. See the repository for license details.

## Author

**Ammar Nasir** — [ammarnasir.com](https://ammarnasir.com)
