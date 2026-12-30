import type { ToolId } from "@/lib/tool-registry";

export interface ToolCopy {
  name: string;
  summary: string;
}

export const TOOL_COPY: Record<ToolId, ToolCopy> = {
  "unix-timestamp": {
    name: "Unix Timestamp",
    summary: "Convert Unix timestamps to readable dates",
  },
  timer: {
    name: "Timer",
    summary: "Countdown with presets, a progress bar and an alarm",
  },
  "jwt-decoder": {
    name: "JWT Decoder",
    summary: "Decode a token's header and payload as JSON",
  },
  "color-picker": {
    name: "Color Picker",
    summary: "Pick a color and convert it between hex, RGB, HSL and OKLCH",
  },
  "video-player": {
    name: "Video Player",
    summary: "Play a local video file",
  },
  "youtube-player": {
    name: "YouTube Player",
    summary: "Paste a YouTube link and watch it here",
  },
  "stacked-textareas": {
    name: "Stacked Textareas",
    summary: "Quick notes, ideas and to-dos in stacked text areas",
  },
  "json-search": {
    name: "JSON Search",
    summary: "Find fields in JSON, with the lines around them",
  },
  base64: {
    name: "Base64",
    summary: "Encode text to Base64 and decode it back",
  },
  "json-prettify": {
    name: "JSON Prettify",
    summary: "Format or minify JSON and sort its keys",
  },
  "md-builder": {
    name: "MD Builder",
    summary: "Review a Markdown file with comments your agent can answer",
  },
  differ: {
    name: "Differ",
    summary: "Compare two texts or JSON files side by side",
  },
};
