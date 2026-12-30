import { describe, expect, it } from "vitest";

import indexHtml from "../../index.html?raw";
import manifestJson from "../../public/manifest.webmanifest?raw";
import { BRAND_COPY } from "@/copy/brand";

const COPY_MODULES = import.meta.glob<Record<string, unknown>>(
  ["./*.ts", "!./*-agent.ts", "!./*.test.ts"],
  { eager: true }
);

const LOWERCASE_START_ALLOWED = new Set([
  "BRAND_COPY.authorSite",
  "JSON_SEARCH_COPY.helpLinesBefore",
  "JSON_SEARCH_COPY.helpLinesAfter",
]);

const FRAGMENTS_PATH = "MD_BUILDER_COPY.fragments.";

const MISSPELLED_NAMES =
  /\b(?:json|jwt|url|markdown|criticmarkup|github|youtube|codex|esc|utf-8|rgb|hsl|oklch|md builder|claude code)\b|(?<!\.)\brawgrid\b|\bbase64\b/;

const FILE_PATHS_AND_COMMANDS = /\/\S+|claude mcp add/g;

function textEntries(value: unknown, path: string): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => textEntries(child, `${path}.${key}`));
}

const ENTRIES = Object.values(COPY_MODULES)
  .flatMap((copyModule) => Object.entries(copyModule))
  .flatMap(([name, copy]) => textEntries(copy, name));

describe("UI copy", () => {
  it("covers every copy file", () => {
    const names = Object.values(COPY_MODULES).flatMap(Object.keys);
    expect(names).toEqual(expect.arrayContaining(["TOOL_COPY", "SHELL_COPY", "MD_BUILDER_COPY"]));
  });

  it("starts every text with a capital letter", () => {
    const lowercase = ENTRIES.filter(
      ([path, text]) =>
        /^[a-z]/.test(text) &&
        !LOWERCASE_START_ALLOWED.has(path) &&
        !path.startsWith(FRAGMENTS_PATH)
    );
    expect(lowercase).toEqual([]);
  });

  it("spells product names and acronyms with their own casing", () => {
    const misspelled = ENTRIES.filter(([, text]) =>
      MISSPELLED_NAMES.test(text.replace(FILE_PATHS_AND_COMMANDS, ""))
    );
    expect(misspelled).toEqual([]);
  });

  it("uses one ellipsis character", () => {
    const threeDots = ENTRIES.filter(
      ([path, text]) => text.includes("...") && path !== "JSON_SEARCH_COPY.helpSyntax"
    );
    expect(threeDots).toEqual([]);
  });

  it("uses the brand copy in the page title and the install manifest", () => {
    const manifest = JSON.parse(manifestJson) as Record<string, string>;
    expect(indexHtml).toContain(`<title>${BRAND_COPY.name}</title>`);
    expect(manifest.name).toBe(BRAND_COPY.name);
    expect(manifest.short_name).toBe(BRAND_COPY.name);
    expect(manifest.description).toBe(BRAND_COPY.description);
  });
});
