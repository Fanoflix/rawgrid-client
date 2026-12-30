import { JSON_PRETTIFY_COPY } from "@/copy/json-prettify";

export interface JsonPrettifyConfig {
  defaultFontSize: number;
  minFontSize: number;
  maxFontSize: number;
}

export const JSON_PRETTIFY_CONFIG: JsonPrettifyConfig = {
  defaultFontSize: 11,
  minFontSize: 7,
  maxFontSize: 18,
};

export type IndentId = "2" | "4" | "tab";

export interface IndentOption {
  id: IndentId;
  label: string;
}

export const INDENT_OPTIONS: IndentOption[] = [
  { id: "2", label: JSON_PRETTIFY_COPY.indents["2"] },
  { id: "4", label: JSON_PRETTIFY_COPY.indents["4"] },
  { id: "tab", label: JSON_PRETTIFY_COPY.indents.tab },
];

export const DEFAULT_INDENT: IndentId = "2";

/** How long the edited pane sits idle before the other pane is rebuilt. */
export const SYNC_DEBOUNCE_MS = 200;

export const DEFAULT_JSON_INPUT =
  '{"name":"Rawgrid","tools":["Base64","JSON Prettify"],"nested":{"ok":true,"count":2}}';
