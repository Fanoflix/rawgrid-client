import { EditorSelection, EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";

import { documentModel } from "@/tools/md-builder/editor/document-editor";
import { selectedText } from "@/tools/md-builder/editor/geometry";

function commentableText(source: string, from = 0, to = source.length) {
  const state = EditorState.create({
    doc: source,
    selection: EditorSelection.single(from, to),
    extensions: documentModel,
  });
  const range = selectedText(state);
  return range && source.slice(range.start, range.end);
}

describe("selectedText", () => {
  it("leaves out surrounding blanks and the symbols at the start of a block", () => {
    expect(commentableText("## A title  ")).toBe("A title");
    expect(commentableText("- item")).toBe("item");
    expect(commentableText("> quoted")).toBe("quoted");
  });

  it("stops at the last text when the selection runs into the next block", () => {
    expect(commentableText("one\n\n- two", 0, 7)).toBe("one");
  });

  it("stays inside a table cell", () => {
    const table = "| a | b |\n| --- | --- |\n| one | two |";
    const start = table.indexOf("one");
    expect(commentableText(table, start - 1, start + 4)).toBe("one");
  });

  it("offers nothing for a selection without text", () => {
    expect(commentableText("one\n\ntwo", 3, 5)).toBeNull();
  });
});
