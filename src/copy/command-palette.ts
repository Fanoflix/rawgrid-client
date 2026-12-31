export interface CommandCopy {
  group: string;
  label: string;
  param?: string;
}

export const COMMAND_PALETTE_COPY = {
  open: "Open command palette",
  trigger: "Do everything via keyboard",
  searchPlaceholder: "Type a command…",
  noResults: "No commands found",
} as const;

export const COMMAND_GROUPS = {
  timer: "Timer",
  jwt: "JWT",
  timestamp: "Timestamp",
  color: "Color",
  youTube: "YouTube",
  notes: "Notes",
  jsonSearch: "JSON Search",
  base64: "Base64",
  jsonPrettify: "JSON Prettify",
  differ: "Differ",
  mdBuilder: "MD Builder",
  theme: "Theme",
  settings: "Settings",
  fontScale: "Font scale",
  layout: "Layout",
  focus: "Focus",
} as const;

export const COMMAND_COPY = {
  "timer-play": { group: COMMAND_GROUPS.timer, label: "Play" },
  "timer-pause": { group: COMMAND_GROUPS.timer, label: "Pause" },
  "timer-stop": { group: COMMAND_GROUPS.timer, label: "Stop" },
  "timer-set": { group: COMMAND_GROUPS.timer, label: "Set time", param: "HH:MM:SS" },
  "jwt-decode": { group: COMMAND_GROUPS.jwt, label: "Decode token", param: "Paste token" },
  "timestamp-convert": {
    group: COMMAND_GROUPS.timestamp,
    label: "Convert",
    param: "Timestamp value",
  },
  "color-set": { group: COMMAND_GROUPS.color, label: "Set color", param: "#RRGGBB" },
  "youtube-load": { group: COMMAND_GROUPS.youTube, label: "Load video", param: "YouTube URL" },
  "notes-add": { group: COMMAND_GROUPS.notes, label: "Add note", param: "Note text" },
  "json-load": { group: COMMAND_GROUPS.jsonSearch, label: "Load JSON", param: "Paste JSON" },
  "base64-encode": { group: COMMAND_GROUPS.base64, label: "Encode text", param: "Text to encode" },
  "base64-decode": { group: COMMAND_GROUPS.base64, label: "Decode Base64", param: "Paste Base64" },
  "json-prettify-set": {
    group: COMMAND_GROUPS.jsonPrettify,
    label: "Prettify JSON",
    param: "Paste JSON",
  },
  "json-prettify-minify": { group: COMMAND_GROUPS.jsonPrettify, label: "Minify JSON" },
  "json-prettify-pretty": { group: COMMAND_GROUPS.jsonPrettify, label: "Expand JSON" },
  "differ-set-original": {
    group: COMMAND_GROUPS.differ,
    label: "Set original",
    param: "Original text",
  },
  "differ-set-changed": {
    group: COMMAND_GROUPS.differ,
    label: "Set changed",
    param: "Changed text",
  },
  "differ-swap": { group: COMMAND_GROUPS.differ, label: "Swap sides" },
  "differ-clear": { group: COMMAND_GROUPS.differ, label: "Clear both sides" },
  "differ-next": { group: COMMAND_GROUPS.differ, label: "Next change" },
  "differ-previous": { group: COMMAND_GROUPS.differ, label: "Previous change" },
  "differ-json": { group: COMMAND_GROUPS.differ, label: "Toggle JSON mode" },
  "differ-whitespace": { group: COMMAND_GROUPS.differ, label: "Toggle ignore whitespace" },
  "differ-collapse": { group: COMMAND_GROUPS.differ, label: "Toggle collapse unchanged" },
  "md-builder-open": { group: COMMAND_GROUPS.mdBuilder, label: "Open file" },
  "md-builder-upload": { group: COMMAND_GROUPS.mdBuilder, label: "Upload Markdown" },
  "md-builder-save": { group: COMMAND_GROUPS.mdBuilder, label: "Save changes" },
  "md-builder-undo": { group: COMMAND_GROUPS.mdBuilder, label: "Undo edit" },
  "md-builder-redo": { group: COMMAND_GROUPS.mdBuilder, label: "Redo edit" },
  "md-builder-outline": { group: COMMAND_GROUPS.mdBuilder, label: "Toggle contents" },
  "md-builder-find": { group: COMMAND_GROUPS.mdBuilder, label: "Find in document" },
  "md-builder-last-diff": { group: COMMAND_GROUPS.mdBuilder, label: "Toggle last diff" },
  "md-builder-refresh": { group: COMMAND_GROUPS.mdBuilder, label: "Reload from disk" },
  "md-builder-paste": { group: COMMAND_GROUPS.mdBuilder, label: "Paste Markdown" },
  "md-builder-copy": { group: COMMAND_GROUPS.mdBuilder, label: "Copy Markdown" },
  "theme-dark": { group: COMMAND_GROUPS.theme, label: "Dark mode" },
  "theme-light": { group: COMMAND_GROUPS.theme, label: "Light mode" },
  "settings-open": { group: COMMAND_GROUPS.settings, label: "Open settings" },
  "font-scale-increase": { group: COMMAND_GROUPS.fontScale, label: "Bigger text" },
  "font-scale-decrease": { group: COMMAND_GROUPS.fontScale, label: "Smaller text" },
  "font-scale-reset": { group: COMMAND_GROUPS.fontScale, label: "Reset text size" },
  "layout-reset": { group: COMMAND_GROUPS.layout, label: "Reset layout" },
  "layout-edit": { group: COMMAND_GROUPS.layout, label: "Toggle edit mode" },
  "layout-unfocus": { group: COMMAND_GROUPS.focus, label: "Exit focus mode" },
  "layout-sidebar": { group: COMMAND_GROUPS.focus, label: "Toggle focus mode sidebar" },
} as const satisfies Record<string, CommandCopy>;

export type CommandId = keyof typeof COMMAND_COPY;
