export const DOCUMENT_THEMES = [
  "simple",
  "rawgrid",
  "github",
  "latex",
  "writ",
  "sakura",
  "water",
  "modest",
  "almond",
  "retro",
] as const;
export const DOCUMENT_WIDTHS = ["narrow", "medium", "wide", "full"] as const;
export const DOCUMENT_SCHEMES = ["auto", "light", "dark"] as const;

export type DocumentTheme = (typeof DOCUMENT_THEMES)[number];
export type DocumentWidth = (typeof DOCUMENT_WIDTHS)[number];
export type DocumentScheme = (typeof DOCUMENT_SCHEMES)[number];

export interface DocumentAppearance {
  theme: DocumentTheme;
  width: DocumentWidth;
  scheme: DocumentScheme;
}

export const DEFAULT_DOCUMENT_APPEARANCE: DocumentAppearance = {
  theme: "simple",
  width: "medium",
  scheme: "auto",
};

export const DOCUMENT_THEME_COMMAND = "md-builder:theme";

function knownOption<Option extends string>(
  options: readonly Option[],
  value: unknown,
  fallback: Option
) {
  return options.find((option) => option === value) ?? fallback;
}

export function isDocumentTheme(value: unknown): value is DocumentTheme {
  return DOCUMENT_THEMES.some((theme) => theme === value);
}

export function serializeDocumentAppearance(appearance: DocumentAppearance) {
  return JSON.stringify(appearance);
}

export function deserializeDocumentAppearance(raw: string): DocumentAppearance {
  try {
    const stored = JSON.parse(raw) as Partial<Record<keyof DocumentAppearance, unknown>> | null;
    return {
      theme: knownOption(DOCUMENT_THEMES, stored?.theme, DEFAULT_DOCUMENT_APPEARANCE.theme),
      width: knownOption(DOCUMENT_WIDTHS, stored?.width, DEFAULT_DOCUMENT_APPEARANCE.width),
      scheme: knownOption(DOCUMENT_SCHEMES, stored?.scheme, DEFAULT_DOCUMENT_APPEARANCE.scheme),
    };
  } catch {
    return DEFAULT_DOCUMENT_APPEARANCE;
  }
}
