import type { StateCommand } from "@codemirror/state";
import { EditorSelection, EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";

import {
  deleteBackward,
  deleteForward,
  indent,
  insertLineBreak,
  outdent,
  splitBlock,
  toggleFormat,
} from "@/tools/md-builder/editor/commands";
import { documentModel } from "@/tools/md-builder/editor/document-editor";
import {
  deleteBackwardInCell,
  goToCellBelow,
  goToNextCell,
  runTableAction,
} from "@/tools/md-builder/editor/table-commands";

const CURSOR = "‸";

function stateFrom(marked: string) {
  const [before, ...rest] = marked.split(CURSOR);
  const doc = before + rest.join("");
  const anchor = before.length;
  const head = rest.length > 1 ? anchor + rest[0].length : anchor;
  return EditorState.create({
    doc,
    selection: EditorSelection.single(anchor, head),
    extensions: documentModel,
  });
}

function show(state: EditorState) {
  const { from, to, empty } = state.selection.main;
  const doc = state.doc.toString();
  const end = empty ? "" : doc.slice(from, to) + CURSOR;
  return doc.slice(0, from) + CURSOR + end + doc.slice(to);
}

function run(marked: string, ...commands: StateCommand[]) {
  let state = stateFrom(marked);
  for (const command of commands) {
    command({
      state,
      dispatch: (transaction) => {
        state = transaction.state;
      },
    });
  }
  return show(state);
}

const type =
  (text: string): StateCommand =>
  ({ state, dispatch }) => {
    dispatch(state.update(state.replaceSelection(text), { userEvent: "input.type" }));
    return true;
  };

describe("Enter in text", () => {
  it("starts a new paragraph", () => {
    expect(run("One‸ two", splitBlock)).toBe("One\n\n‸two");
  });

  it("starts a paragraph after a heading", () => {
    expect(run("# Title‸\n\nText", splitBlock, type("New"))).toBe("# Title\n\nNew‸\n\nText");
  });

  it("adds one more line when the line is already empty", () => {
    expect(run("One‸", splitBlock, splitBlock)).toBe("One\n\n\n‸");
  });

  it("adds a hard break on Shift+Enter", () => {
    expect(run("One‸ two", insertLineBreak)).toBe("One\\\n‸two");
  });

  it("opens a line above when the cursor is at the start of a heading", () => {
    expect(run("# ‸Title", splitBlock)).toBe("\n\n# ‸Title");
  });

  it("replaces selected text", () => {
    expect(run("One ‸two‸ three", splitBlock)).toBe("One\n\n‸three");
  });
});

describe("Enter in lists", () => {
  it("continues a bullet list", () => {
    expect(run("- one‸", splitBlock)).toBe("- one\n- ‸");
  });

  it("splits an item", () => {
    expect(run("- one‸ two\n- three", splitBlock)).toBe("- one\n- ‸two\n- three");
  });

  it("continues and renumbers an ordered list", () => {
    expect(run("1. one‸\n2. two\n3. three", splitBlock)).toBe("1. one\n2. ‸\n3. two\n4. three");
  });

  it("keeps lists that use one number for every item", () => {
    expect(run("1. one‸\n1. two", splitBlock)).toBe("1. one\n1. ‸\n1. two");
  });

  it("adds an unticked task", () => {
    expect(run("- [x] done‸", splitBlock)).toBe("- [x] done\n- [ ] ‸");
  });

  it("keeps blank lines between items of a loose list", () => {
    expect(run("- one\n\n- two‸", splitBlock)).toBe("- one\n\n- two\n\n- ‸");
  });

  it("leaves the list from an empty item", () => {
    expect(run("- one‸", splitBlock, splitBlock)).toBe("- one\n\n‸");
  });

  it("outdents an empty nested item", () => {
    expect(run("- one\n  - two‸", splitBlock, splitBlock)).toBe("- one\n  - two\n- ‸");
  });

  it("continues a list inside a quote", () => {
    expect(run("> - one‸", splitBlock)).toBe("> - one\n> - ‸");
  });
});

describe("Enter in quotes and code", () => {
  it("continues a quote", () => {
    expect(run("> one‸", splitBlock)).toBe("> one\n>\n> ‸");
  });

  it("leaves a quote from an empty line", () => {
    expect(run("> one‸", splitBlock, splitBlock)).toBe("> one\n\n‸");
  });

  it("keeps the indentation of code", () => {
    expect(run("```js\n  a();‸\n```", splitBlock)).toBe("```js\n  a();\n  ‸\n```");
  });

  it("closes a fence that was just opened", () => {
    expect(run("```js‸", splitBlock)).toBe("```js\n‸\n```");
  });
});

describe("Backspace at the start of a block", () => {
  it("joins paragraphs", () => {
    expect(run("One\n\n‸Two", deleteBackward)).toBe("One‸Two");
  });

  it("turns a heading into text", () => {
    expect(run("## ‸Title", deleteBackward)).toBe("‸Title");
  });

  it("removes a bullet and keeps the text apart from the list", () => {
    expect(run("- one\n- ‸two\n- three", deleteBackward)).toBe("- one\n\n‸two\n\n- three");
  });

  it("outdents a nested item", () => {
    expect(run("- one\n  - ‸two", deleteBackward)).toBe("- one\n- ‸two");
  });

  it("removes a quote mark", () => {
    expect(run("> ‸one", deleteBackward)).toBe("‸one");
  });

  it("removes an empty line and returns to the text above", () => {
    expect(run("One‸\n\nTwo", splitBlock, deleteBackward)).toBe("One‸\n\nTwo");
  });

  it("removes a divider", () => {
    expect(run("One\n\n---\n\n‸Two", deleteBackward)).toBe("One\n\n‸Two");
  });

  it("never pulls text into a table", () => {
    const table = "| a | b |\n| --- | --- |\n| c | d |";
    expect(run(`${table}\n\n‸Two`, deleteBackward)).toBe(
      "| a | b |\n| --- | --- |\n| c | d‸ |\n\nTwo"
    );
  });

  it("removes an empty code block", () => {
    expect(run("```\n‸\n```", deleteBackward)).toBe("‸");
  });
});

describe("Delete at the end of a block", () => {
  it("joins the next paragraph", () => {
    expect(run("One‸\n\nTwo", deleteForward)).toBe("One‸Two");
  });
});

describe("Tab in lists", () => {
  it("nests an item under the one above", () => {
    expect(run("- one\n- two‸", indent)).toBe("- one\n  - two‸");
  });

  it("restarts numbering when nesting", () => {
    expect(run("1. one\n2. two‸\n3. three", indent)).toBe("1. one\n   1. two‸\n2. three");
  });

  it("moves an item back out", () => {
    expect(run("- one\n  - two‸", outdent)).toBe("- one\n- two‸");
  });

  it("leaves the first item alone", () => {
    expect(run("- one‸", indent)).toBe("- one‸");
  });

  it("keeps Tab inside code", () => {
    expect(run("```\na‸\n```", indent)).toBe("```\na  ‸\n```");
  });
});

describe("formatting", () => {
  it("makes the word at the cursor bold and back", () => {
    expect(run("one tw‸o", toggleFormat("bold"))).toBe("one **tw‸o**");
    expect(run("one **tw‸o**", toggleFormat("bold"))).toBe("one tw‸o");
  });

  it("wraps a selection", () => {
    expect(run("one ‸two‸", toggleFormat("italic"))).toBe("one *‸two‸*");
  });

  it("leaves list and heading marks outside", () => {
    expect(run("‸- one‸", toggleFormat("bold"))).toBe("‸- **one‸**");
  });
});

describe("tables", () => {
  const TABLE = "| Name | Age |\n| --- | --- |\n| Ali‸ | 30 |";

  it("moves between cells with Tab", () => {
    expect(run(TABLE, goToNextCell(1))).toBe("| Name | Age |\n| --- | --- |\n| Ali | 30‸ |");
  });

  it("adds a row from the last cell", () => {
    expect(run(TABLE, goToNextCell(1), goToNextCell(1), type("Sara"))).toBe(
      "| Name | Age |\n| --- | --- |\n| Ali | 30 |\n| Sara‸ |  |"
    );
  });

  it("goes down with Enter, adds a row, then leaves from an empty row", () => {
    expect(run(TABLE, goToCellBelow, goToCellBelow)).toBe(
      "| Name | Age |\n| --- | --- |\n| Ali | 30 |\n\n‸"
    );
  });

  it("escapes a typed pipe", () => {
    expect(run(TABLE, type("|"))).toBe("| Name | Age |\n| --- | --- |\n| Ali\\|‸ | 30 |");
  });

  it("clears cells when a selection crosses them", () => {
    expect(run("| Na‸me | Age |\n| --- | --- |\n| Al‸i | 30 |", type("x"))).toBe(
      "| Nax‸ |  |\n| --- | --- |\n| i | 30 |"
    );
  });

  it("keeps the table when the cursor deletes at a cell start", () => {
    expect(run("| Name | Age |\n| --- | --- |\n| Ali | ‸30 |", deleteBackwardInCell)).toBe(
      "| Name | Age |\n| --- | --- |\n| Ali‸ | 30 |"
    );
  });

  it("starts a table from a typed header row", () => {
    expect(run("|name|age|‸", splitBlock, type("Ali"))).toBe(
      "|name|age|\n| --- | --- |\n| Ali‸ |  |"
    );
  });

  it("deletes the whole table", () => {
    expect(run(`Before\n\n${TABLE}\n\nAfter`, runTableAction({ kind: "delete-table" }))).toBe(
      "Before\n\n‸After"
    );
  });

  it("sets alignment and moves columns", () => {
    expect(run(TABLE, runTableAction({ kind: "align", align: "right" }))).toContain("--:");
    expect(run(TABLE, runTableAction({ kind: "move-column", step: 1 }))).toBe(
      "| Age | Name |\n| --- | --- |\n| 30 | Ali‸ |"
    );
  });
});
