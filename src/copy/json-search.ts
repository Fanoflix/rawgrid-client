export const JSON_SEARCH_COPY = {
  help: [
    "Type the fields to find, then how many lines to show around each one.",
    "For example, email, status [0,1] shows every email and status with 0 lines before and 1 line after.",
  ],
  queryPlaceholder: "Field, field [linesBefore,linesAfter]",
  jsonPlaceholder: "Paste JSON",
  jsonLabel: "JSON to search",
  parsing: "Parsing JSON…",
  noMatches: "No matches",
  matchCount: (count: number) => `${count} ${count === 1 ? "match" : "matches"}`,
  noFields: "Add fields to search",
  invalidJson: "Invalid JSON input.",
} as const;
