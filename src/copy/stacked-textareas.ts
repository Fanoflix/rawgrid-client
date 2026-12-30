export const STACKED_TEXTAREAS_COPY = {
  add: "Add note",
  placeholder: "Notes, ideas, to-dos…",
  copyText: "Copy text",
  capitalize: "Capitalize",
  allCaps: "All caps",
  allLowercase: "All lowercase",
  removeText: "Remove note",
  removePrompt: "This note has text in it. Remove it anyway?",
  localTimeZone: "Local",
  noteCount: (count: number) => `${count} ${count === 1 ? "note" : "notes"}`,
} as const;
