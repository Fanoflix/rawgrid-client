const lineCount = (lines: number) => `${lines} ${lines === 1 ? "line" : "lines"}`;

export const JSON_PRETTIFY_COPY = {
  help: [
    "Both panes are editable — type in either one and the other rebuilds shortly after you stop. Pick an indent, toggle Minify to strip whitespace, or sort keys A–Z. Parse errors point at the line and column.",
    "Click the arrow beside a { or [ to fold it. Fold all closes every level, so opening one shows its keys and keeps the rest folded. Folds stay put when the pane is rebuilt.",
  ],
  indentPlaceholder: "Indent",
  indents: { "2": "2 spaces", "4": "4 spaces", tab: "Tab" },
  minify: "Minify",
  sortKeys: "Sort keys",
  syncing: "Syncing…",
  input: "Input",
  inputPlaceholder: "Paste JSON",
  copyInput: "Copy input JSON",
  clearInput: "Clear input",
  prettified: "Prettified",
  minified: "Minified",
  outputPlaceholder: "Formatted JSON",
  copyOutput: "Copy formatted JSON",
  clearOutput: "Clear formatted JSON",
  invalidJson: "Invalid JSON",
  byteUnits: { bytes: "B", kilobytes: "KB", megabytes: "MB" },
  lineCount,
  stats: (lines: number, size: string) => `${lineCount(lines)} | ${size}`,
  errorPosition: (message: string, line: number, column: number) =>
    `${message} (line ${line}, column ${column})`,
} as const;
