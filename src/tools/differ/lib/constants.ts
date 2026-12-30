import type { IndentId } from "@/tools/json-prettify/lib/constants";

export interface DifferConfig {
  defaultFontSize: number;
  minFontSize: number;
  maxFontSize: number;
  jsonIndent: IndentId;
  maxFileBytes: number;
  diffScanLimit: number;
  diffTimeoutMs: number;
  collapseMargin: number;
  collapseMinSize: number;
}

export const DIFFER_CONFIG: DifferConfig = {
  defaultFontSize: 11,
  minFontSize: 7,
  maxFontSize: 18,
  jsonIndent: "2",
  maxFileBytes: 10 * 1024 * 1024,
  diffScanLimit: 500,
  diffTimeoutMs: 2000,
  collapseMargin: 3,
  collapseMinSize: 4,
};

export type DiffSide = "original" | "changed";

export const DIFF_SIDES: readonly DiffSide[] = ["original", "changed"];

export type ChangeDirection = 1 | -1;

export interface DifferSettings {
  original: string;
  changed: string;
  isJsonMode: boolean;
  isIgnoringWhitespace: boolean;
  isCollapsingUnchanged: boolean;
}

export const DEFAULT_ORIGINAL = [
  "Rawgrid Differ",
  "Paste text on both sides",
  "Changes show up as you type",
  "",
].join("\n");

export const DEFAULT_CHANGED = [
  "Rawgrid Differ",
  "Paste or drop a file on both sides",
  "Changes show up as you type",
  "JSON mode formats both sides first",
  "",
].join("\n");

export const DEFAULT_DIFFER_SETTINGS: DifferSettings = {
  original: DEFAULT_ORIGINAL,
  changed: DEFAULT_CHANGED,
  isJsonMode: false,
  isIgnoringWhitespace: false,
  isCollapsingUnchanged: false,
};

export const DIFFER_COMMANDS = {
  swap: "differ:swap",
  clear: "differ:clear",
  next: "differ:next",
  previous: "differ:previous",
  json: "differ:json",
  whitespace: "differ:whitespace",
  collapse: "differ:collapse",
  setOriginal: "differ:set-original",
  setChanged: "differ:set-changed",
} as const;
