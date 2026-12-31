import { describe, expect, it } from "vitest";

import { applyTextEdit, mergeTextEdits } from "@/tools/md-builder/lib/text-edit";
import type { TextEdit } from "@/tools/md-builder/lib/text-edit";

const SOURCE = "one two three";

function edit(start: number, before: string, after: string): TextEdit {
  return { start, before, after, anchors: [] };
}

function commentOn(quote: string) {
  const start = SOURCE.indexOf(quote);
  return { id: 1, start, end: start + quote.length, notes: ["note"] };
}

function quoteAfter(quote: string, change: TextEdit) {
  const edited = applyTextEdit({ source: SOURCE, comments: [commentOn(quote)] }, change);
  const [comment] = edited?.comments ?? [];
  return edited?.source.slice(comment.start, comment.end);
}

describe("applyTextEdit", () => {
  it("keeps a comment on its words when text is typed around it", () => {
    expect(quoteAfter("two", edit(0, "", "zero "))).toBe("two");
    expect(quoteAfter("two", edit(4, "", "x"))).toBe("two");
    expect(quoteAfter("two", edit(7, "", "x"))).toBe("two");
    expect(quoteAfter("two", edit(5, "", "x"))).toBe("txwo");
  });

  it("refuses an edit when the text it replaces is no longer there", () => {
    expect(applyTextEdit({ source: SOURCE, comments: [] }, edit(4, "TWO", "2"))).toBeNull();
  });

  it("keeps a comment inside one block when a blank line is typed into it", () => {
    expect(quoteAfter("two three", edit(7, " ", "\n\n"))).toBe("two");
  });
});

describe("mergeTextEdits", () => {
  it("gives the same text as the two edits in a row", () => {
    const pairs: [TextEdit, TextEdit][] = [
      [edit(3, "", "ab"), edit(5, "", "c")],
      [edit(3, "", "ab"), edit(4, "b", "")],
      [edit(4, "two", "2"), edit(3, " 2 ", "-")],
      [edit(4, "two", "2"), edit(5, " th", "")],
      [edit(4, "two", "2"), edit(2, "e ", "")],
    ];
    for (const [first, second] of pairs) {
      const inTwoSteps = applyTextEdit(applyTextEdit({ source: SOURCE, comments: [] }, first)!, second);
      const merged = mergeTextEdits(first, second);
      expect(applyTextEdit({ source: SOURCE, comments: [] }, merged!)?.source).toBe(inTwoSteps?.source);
    }
  });

  it("keeps edits in different places apart", () => {
    expect(mergeTextEdits(edit(0, "", "a"), edit(8, "", "b"))).toBeNull();
  });
});
