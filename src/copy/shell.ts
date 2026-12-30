export const SHELL_COPY = {
  tagline: "Small toolbox —",
  toggleTheme: "Toggle theme",
  focusMode: "Focus mode",
  enterFocusHint: "Give the hovered tool the whole grid",
  exitFocusHint: "Back to your layout (Esc)",
  editSpaces: "Edit spaces",
  finishEditing: "Done",
  hideSpace: "Hide space",
  dragToMove: "Drag to move",
  dropToSwitch: "Drop and switch spaces",
  hiddenSpaces: (count: number) => `${count} hidden ${count === 1 ? "space" : "spaces"}`,
  exitEditing: {
    message: "You moved, hid or showed spaces while editing. Keep the new layout?",
    keepEditing: "Keep editing",
    discard: "Discard changes",
    keep: "Keep changes",
  },
} as const;
