import { BASE64_COPY } from "@/copy/base64";
import { DIFFER_COPY } from "@/copy/differ";
import { JSON_PRETTIFY_COPY } from "@/copy/json-prettify";
import { JSON_SEARCH_COPY } from "@/copy/json-search";
import { JWT_DECODER_COPY } from "@/copy/jwt-decoder";
import { MD_BUILDER_COPY } from "@/copy/md-builder";
import { TIMER_COPY } from "@/copy/timer";
import type { ToolId } from "@/lib/tool-registry";

export interface ToolCopy {
  name: string;
  summary: string;
  help?: readonly string[];
}

export const TOOL_COPY: Record<ToolId, ToolCopy> = {
  "unix-timestamp": {
    name: "Unix Timestamp",
    summary: "Convert Unix timestamps to readable dates",
  },
  timer: {
    name: "Timer",
    summary: "Countdown with presets, a progress bar and an alarm",
    help: TIMER_COPY.help,
  },
  "jwt-decoder": {
    name: "JWT Decoder",
    summary: "Decode a token's header and payload as JSON",
    help: JWT_DECODER_COPY.help,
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
    help: JSON_SEARCH_COPY.help,
  },
  base64: {
    name: "Base64",
    summary: "Encode text to Base64 and decode it back",
    help: BASE64_COPY.help,
  },
  "json-prettify": {
    name: "JSON Prettify",
    summary: "Format or minify JSON and sort its keys",
    help: JSON_PRETTIFY_COPY.help,
  },
  "md-builder": {
    name: "MD Builder",
    summary: "Review a Markdown file with comments your agent can answer",
    help: MD_BUILDER_COPY.help,
  },
  differ: {
    name: "Differ",
    summary: "Compare two texts or JSON files side by side",
    help: DIFFER_COPY.help,
  },
};
