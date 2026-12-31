import { describe, expect, it } from "vitest";

import { documentOutline, filterOutline } from "@/tools/md-builder/lib/document-outline";
import { findMatches, matchFrom, stepMatch } from "@/tools/md-builder/lib/find-text";

const DOCUMENT = [
  "---",
  "title: Not a heading",
  "---",
  "",
  "# Refund **retries**",
  "",
  "### Waits for `retry()`",
  "",
  "```",
  "# not a heading",
  "```",
  "",
  "Open questions",
  "---",
  "",
  "#",
  "",
  "## See [the docs](https://example.com)",
].join("\n");

describe("documentOutline", () => {
  it("lists headings with nesting and without Markdown symbols", () => {
    expect(documentOutline(DOCUMENT).map(({ depth, title }) => [depth, title])).toEqual([
      [0, "Refund retries"],
      [1, "Waits for retry()"],
      [1, "Open questions"],
      [1, "See the docs"],
    ]);
  });

  it("keeps the parents of matching titles and marks them as not matching", () => {
    const shown = filterOutline(documentOutline(DOCUMENT), " WAITS ");
    expect(shown.map(({ title, isMatch }) => [title, isMatch])).toEqual([
      ["Refund retries", false],
      ["Waits for retry()", true],
    ]);
    expect(filterOutline(documentOutline(DOCUMENT), "nothing")).toEqual([]);
  });
});

describe("findMatches", () => {
  function found(source: string, query: string) {
    return findMatches(source, query).map(({ start, end }) => source.slice(start, end));
  }

  it("ignores case and finds words across Markdown symbols and line breaks", () => {
    expect(found("Try **three** times. THREE.", "three")).toEqual(["three", "THREE"]);
    expect(found("try **three** times", "three times")).toEqual(["three** times"]);
    expect(found("wait one\nsecond", "one second")).toEqual(["one\nsecond"]);
  });

  it("finds text inside links and code, and says when it is hidden", () => {
    const source = "[docs](https://example.com) and `code`";
    expect(findMatches(source, "example")[0].isInSyntax).toBe(true);
    expect(findMatches(source, "code")[0].isInSyntax).toBe(false);
  });

  it("treats special characters as plain text", () => {
    expect(found("a (b) c", "(b)")).toEqual(["(b)"]);
    expect(found("anything", "")).toEqual([]);
  });

  it("steps forward and back in a circle", () => {
    const matches = findMatches("a b a b a", "a");
    expect(matchFrom(matches, 2)).toBe(1);
    expect(matchFrom(matches, 9)).toBe(0);
    expect(stepMatch(2, 3, 1)).toBe(0);
    expect(stepMatch(0, 3, -1)).toBe(2);
    expect(stepMatch(0, 0, 1)).toBe(0);
  });
});
