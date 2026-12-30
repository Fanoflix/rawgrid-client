export const FONT_COPY = {
  ui: {
    "nunito-sans": "Nunito Sans",
    inter: "Inter",
    geist: "Geist",
    "ibm-plex-sans": "IBM Plex Sans",
    system: "System",
  },
  mono: {
    system: "System Mono",
    "jetbrains-mono": "JetBrains Mono",
    "geist-mono": "Geist Mono",
    "fira-code": "Fira Code",
  },
} as const;

export const SETTINGS_COPY = {
  title: "Settings",
  close: "Close settings",
  editInJson: "Edit in JSON",
  editInForm: "Edit in form",
  fonts: "Fonts",
  fontSize: "Font size",
  fontLabels: { ui: "UI font", mono: "Code font" },
  theme: "Theme",
  mode: "Mode",
  colorsTitle: { light: "Light mode colors", dark: "Dark mode colors" },
  modeNames: { light: "Light mode", dark: "Dark mode" },
  colorLabels: { background: "Background", primary: "Primary", secondary: "Secondary" },
  colorHints: {
    background: "The page, panels and popovers",
    primary: "Buttons, highlights, active states",
    secondary: "Comment cards, muted surfaces",
  },
  colorInputLabel: (modeName: string, colorLabel: string) => `${modeName}: ${colorLabel}`,
  hexInputLabel: (colorLabel: string) => `${colorLabel} hex`,
  resetMode: "Reset colors for this mode",
  jsonHint:
    "Every setting is listed. Click a swatch or ▾ to pick a value. Valid JSON applies as you type.",
  jsonLabel: "Settings JSON",
  jsonValid: "Valid · Applied",
  loadDefaults: "Load defaults",
  copyJson: "Copy settings JSON",
  pickColorFor: (path: string) => `Pick a color for ${path}`,
  pickFontFor: (path: string) => `Pick a font for ${path}`,
  errors: {
    documentPath: "JSON",
    expectedObject: "Expected an object",
    expectedHexColor: 'Expected a hex color like "#e7000b"',
    expectedOneOf: (options: string) => `Expected one of ${options}`,
    unknownKey: (options: string) => `Unknown key, expected one of ${options}`,
  },
} as const;
