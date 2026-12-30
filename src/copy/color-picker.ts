export const COLOR_PICKER_COPY = {
  picker: "Color picker",
  formats: {
    hex: "Hex",
    rgb: "RGB",
    hsl: "HSL",
    hwb: "HWB",
    oklch: "OKLCH",
    oklab: "OKLab",
  },
  copyFormat: (format: string) => `Copy ${format}`,
} as const;
