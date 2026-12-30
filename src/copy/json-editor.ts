const countLabel = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

export const JSON_EDITOR_COPY = {
  copyKey: "Copy key",
  copyValue: "Copy value",
  copyKeyOf: (key: string) => `Copy key ${key}`,
  copyValueOf: (key: string) => `Copy value of ${key}`,
  keyLetter: "K",
  valueLetter: "V",
  fold: "Fold",
  unfold: "Unfold",
  unfoldSummary: (summary: string) => `Unfold ${summary}`,
  foldAll: "Fold all",
  unfoldAll: "Unfold all",
  foldAllIn: (pane: string) => `Fold all in ${pane}`,
  unfoldAllIn: (pane: string) => `Unfold all in ${pane}`,
  folded: "…",
  keyCount: (count: number) => countLabel(count, "key", "keys"),
  itemCount: (count: number) => countLabel(count, "item", "items"),
} as const;
