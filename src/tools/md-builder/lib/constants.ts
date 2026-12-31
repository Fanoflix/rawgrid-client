import { COMMON_COPY } from "@/copy/common";
import { MD_BUILDER_COPY } from "@/copy/md-builder";

export interface MdBuilderConfig {
  defaultFontSize: number;
  minFontSize: number;
  maxFontSize: number;
  diskPollMs: number;
  excerptLength: number;
  outlineMinWidth: number;
  focusScrollMs: number;
  blinkMs: number;
  diffFlashMs: number;
  copiedFeedbackMs: number;
  liveScanMs: number;
  agentAwayMs: number;
  typingPauseMs: number;
  eventQuoteEdge: number;
  waitDefaultSeconds: number;
  waitMaxSeconds: number;
}

export const MD_BUILDER_CONFIG: MdBuilderConfig = {
  defaultFontSize: 13,
  minFontSize: 10,
  maxFontSize: 20,
  diskPollMs: 2000,
  excerptLength: 160,
  outlineMinWidth: 896,
  focusScrollMs: 250,
  blinkMs: 900,
  diffFlashMs: 5000,
  copiedFeedbackMs: 1000,
  liveScanMs: 4000,
  agentAwayMs: 120_000,
  typingPauseMs: 1000,
  eventQuoteEdge: 300,
  waitDefaultSeconds: 50,
  waitMaxSeconds: 50,
};

export const DEFAULT_DOCUMENT_NAME = "untitled.md";
export const PASTED_DOCUMENT_NAME = "pasted.md";
export const REVIEWED_SUFFIX = ".reviewed";

export const ACCEPTED_MARKDOWN_EXTENSIONS = ".md,.markdown,.txt";

export const MARKDOWN_PICKER_TYPES = [
  {
    description: "Markdown",
    accept: {
      "text/markdown": [".md", ".markdown"],
      "text/plain": [".txt"],
    },
  },
];

export const MD_BUILDER_COMMANDS = {
  open: "md-builder:open",
  upload: "md-builder:upload",
  save: "md-builder:save",
  refresh: "md-builder:refresh",
  paste: "md-builder:paste",
  copy: "md-builder:copy",
  lastDiff: "md-builder:last-diff",
  undo: "md-builder:undo",
  redo: "md-builder:redo",
  outline: "md-builder:outline",
  find: "md-builder:find",
} as const;

export const COMMENT_MOTION = {
  initial: { height: 0, opacity: 0, overflow: "hidden" },
  animate: { height: "auto", opacity: 1, transitionEnd: { overflow: "visible" } },
  exit: { height: 0, opacity: 0, overflow: "hidden" },
  transition: { duration: 0.175, ease: "circOut" },
} as const;

export const COMMENT_SCROLL_DELAY_MS = 195;

export const PENDING_REPLY_DELAY_S = 0.5;

export const COMMENT_SHORTCUT = { key: "Enter", label: COMMON_COPY.keys.enter } as const;
export const FIND_SHORTCUT = { key: "f", nextKey: "g", label: COMMON_COPY.keys.find } as const;
export const UNDO_SHORTCUT = { key: "z", label: COMMON_COPY.keys.undo } as const;
export const CANCEL_SHORTCUT = { key: "Escape", label: COMMON_COPY.keys.escape } as const;

export const LIVE_TOOL_NAMES = {
  getDocument: "get_document",
  waitForActivity: "wait_for_activity",
  reply: "reply",
  applyChange: "apply_change",
  editText: "edit_text",
  comment: "comment",
  setStatus: "set_status",
  addImage: "add_image",
} as const;

export const AGENT_STATUS_MAX_LENGTH = 80;

const NOTE_TEXT_SCHEMA = {
  type: "string",
  description:
    "Markdown, written exactly as you would write your reply to the user in chat: the same paragraphs, lists, bold, code spans and code blocks, with real line breaks. MD Builder renders it the same way. Don't sign it; MD Builder already labels your notes.",
} as const;

export const LIVE_TOOLS = [
  {
    name: LIVE_TOOL_NAMES.getDocument,
    description:
      "Returns the document open in MD Builder: a guide with the user's rules for answering comments, its markdown without comment markup, every comment thread with its id (t1, t2, ...), the line it starts on, the quoted text, and each note with its author (user or agent). Also returns path, the file's path when MD Builder found it in your project, and seq, the number of the latest change. Pass seq to wait_for_activity as sinceSeq and to apply_change as baseSeq.",
    inputSchema: {
      type: "object",
      properties: {
        documentPath: {
          type: "string",
          description:
            "The Markdown file's path, when path comes back null because several files in your project share its name. MD Builder remembers it, so images in the document show.",
        },
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: LIVE_TOOL_NAMES.waitForActivity,
    description:
      "Waits until the user adds, replies to, edits or deletes a comment after sinceSeq, then returns them with the new seq. The user's own edits to the document (edit-text, with the text before in quote and after in note) come along in the same list but don't end the wait. A quote longer than 600 characters arrives as its first and last 300 joined by …, with quoteLength giving its full length, and so does an edit-text note; get_document has the full text. Returns an empty list with timedOut true after timeoutSeconds (at most 50), so call it again. Call it in a loop to keep reviewing, unless get_document's guide tells you to end your turn.",
    inputSchema: {
      type: "object",
      properties: {
        sinceSeq: { type: "integer", description: "The seq you last read; defaults to the current seq" },
        timeoutSeconds: { type: "integer", minimum: 1, maximum: 50 },
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: LIVE_TOOL_NAMES.reply,
    description:
      "Adds your reply to the end of a comment thread. It shows to the user as an agent note, rendered as Markdown.",
    inputSchema: {
      type: "object",
      properties: { threadId: { type: "string" }, text: NOTE_TEXT_SCHEMA },
      required: ["threadId", "text"],
    },
  },
  {
    name: LIVE_TOOL_NAMES.applyChange,
    description:
      "Replaces a thread's quoted text with the change the user asked for or agreed to. The replacement can be several paragraphs, lists or tables, for example a table split in two with a line of text between them. The thread stays open on the first paragraph, list or table of the replacement; only the user can resolve threads. Rejected with new_activity if the user added to the thread after baseSeq, so read their latest note first.",
    inputSchema: {
      type: "object",
      properties: {
        threadId: { type: "string" },
        baseSeq: { type: "integer" },
        replacement: { type: "string" },
      },
      required: ["threadId", "baseSeq", "replacement"],
    },
  },
  {
    name: LIVE_TOOL_NAMES.editText,
    description:
      "Replaces text in the document. old must match the markdown from get_document exactly once and must not overlap a commented passage.",
    inputSchema: {
      type: "object",
      properties: { old: { type: "string" }, new: { type: "string" } },
      required: ["old", "new"],
    },
  },
  {
    name: LIVE_TOOL_NAMES.addImage,
    description:
      "Adds an image to the document on its own line, after the line that contains `after`. path is the image file (PNG, JPG, GIF, WebP, AVIF or SVG, up to 10 MB), absolute or relative to your working directory, and must be inside your project folder; copy an image from elsewhere into the project first, for example into an images folder next to the document. MD Builder writes it as ![alt](path relative to the document) and shows it. after must match the markdown from get_document exactly once. If MD Builder can't find the document in your project, pass documentPath, the Markdown file's path.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string" },
        alt: { type: "string", description: "A short description of the image" },
        after: { type: "string" },
        documentPath: { type: "string" },
      },
      required: ["path", "after"],
    },
  },
  {
    name: LIVE_TOOL_NAMES.setStatus,
    description:
      "Shows a short status line in MD Builder, such as 'Rewriting the problem statement'. Call it before you start on a thread, with that thread's id, so the user sees what you are doing in the header and in the thread itself. Keep it under 80 characters.",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string" }, threadId: { type: "string" } },
      required: ["text"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: LIVE_TOOL_NAMES.comment,
    description:
      "Starts a new thread on a quote that appears exactly once in the markdown and stays within one line.",
    inputSchema: {
      type: "object",
      properties: { quote: { type: "string" }, text: NOTE_TEXT_SCHEMA },
      required: ["quote", "text"],
    },
  },
];

export const LIVE_SETUP_COMMANDS = [
  {
    id: "claude",
    label: MD_BUILDER_COPY.live.setupAgents.claude,
    command: "claude plugin marketplace add Fanoflix/rawgrid-client && claude plugin install rawgrid@rawgrid",
  },
  { id: "codex", label: MD_BUILDER_COPY.live.setupAgents.codex, command: "codex mcp add rawgrid -- npx -y @rawgrid/client-mcp@latest" },
  {
    id: "cursor",
    label: MD_BUILDER_COPY.live.setupAgents.cursor,
    command: JSON.stringify(
      { mcpServers: { rawgrid: { command: "npx", args: ["-y", "@rawgrid/client-mcp@latest"] } } },
      null,
      2
    ),
  },
] as const;
