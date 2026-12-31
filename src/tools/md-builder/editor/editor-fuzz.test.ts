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
import {
  documentModel,
  editsFrom,
} from "@/tools/md-builder/editor/document-editor";
import { parsedField } from "@/tools/md-builder/editor/markdown-state";
import {
  deleteBackwardInCell,
  goToCellBelow,
  goToNextCell,
  runTableAction,
  type TableAction,
} from "@/tools/md-builder/editor/table-commands";
import { structureField } from "@/tools/md-builder/editor/structure";
import { markdownParser } from "@/tools/md-builder/lib/markdown-parser";
import { applyTextEdit } from "@/tools/md-builder/lib/text-edit";

const DOCUMENT = `---
title: Plan
---

# Launch plan

Intro with **bold**, *italic* and a [link](https://example.com).
Second line of it.

- one
- two
  1. nested
  2. again

- [ ] task
- [x] done

| Name | Age | City |
| :--- | ---: | --- |
| Ali | 30 | Lahore |
| Sara | | Karachi |

> quoted
> more

\`\`\`js
const a = 1;
\`\`\`

---

Last words
===

End`;

const TYPED = ["a", " ", "|", "*", "`", "- ", "1. ", "#", "> ", "\\", "\n", "x y", "[ ]", "```", "---"];
const TABLE_ACTIONS: TableAction[] = [
  { kind: "insert-row", side: "above" },
  { kind: "insert-row", side: "below" },
  { kind: "delete-row" },
  { kind: "move-row", step: 1 },
  { kind: "insert-column", side: "left" },
  { kind: "insert-column", side: "right" },
  { kind: "delete-column" },
  { kind: "move-column", step: -1 },
  { kind: "align", align: "center" },
  { kind: "delete-table" },
];

function seeded(seed: number) {
  let value = seed;
  return (limit: number) => {
    value = (value * 1103515245 + 12345) % 2147483648;
    return Math.floor((value / 2147483648) * limit);
  };
}

function plainDelete({ state, dispatch }: Parameters<StateCommand>[0]) {
  const { main } = state.selection;
  const from = main.empty ? Math.max(0, main.from - 1) : main.from;
  if (from === main.to) return true;
  dispatch(state.update({ changes: { from, to: main.to }, userEvent: "delete.backward" }));
  return true;
}

const firstOf =
  (...commands: StateCommand[]): StateCommand =>
  (target) =>
    commands.some((command) => command(target));

const typing =
  (text: string): StateCommand =>
  ({ state, dispatch }) => {
    dispatch(state.update(state.replaceSelection(text), { userEvent: "input.type" }));
    return true;
  };

function randomCommand(pick: (limit: number) => number): StateCommand {
  const commands: StateCommand[] = [
    typing(TYPED[pick(TYPED.length)]),
    typing(TYPED[pick(TYPED.length)]),
    firstOf(goToCellBelow, splitBlock),
    insertLineBreak,
    firstOf(deleteBackwardInCell, deleteBackward, plainDelete),
    deleteForward,
    firstOf(goToNextCell(1), indent),
    firstOf(goToNextCell(-1), outdent),
    toggleFormat("bold"),
    runTableAction(TABLE_ACTIONS[pick(TABLE_ACTIONS.length)]),
  ];
  return commands[pick(commands.length)];
}

function outline(source: string) {
  const names: string[] = [];
  markdownParser.parse(source).iterate({
    enter: (node) => {
      names.push(`${node.name}:${node.from}:${node.to}`);
    },
  });
  return names;
}

describe("random editing", () => {
  it.each(Array.from({ length: 40 }, (_, seed) => seed + 1))(
    "keeps the file, the edits and the structure in step (seed %i)",
    (seed) => {
      const pick = seeded(seed);
      let state = EditorState.create({ doc: DOCUMENT, extensions: documentModel });
      let source = DOCUMENT;

      for (let step = 0; step < 60; step++) {
        const anchor = pick(state.doc.length + 1);
        const head = pick(4) === 0 ? Math.min(state.doc.length, anchor + pick(40)) : anchor;
        state = state.update({ selection: EditorSelection.single(anchor, head) }).state;
        randomCommand(pick)({
          state,
          dispatch: (transaction) => {
            for (const edit of editsFrom([transaction])) {
              source = applyTextEdit({ source, comments: [] }, edit)?.source ?? "";
            }
            state = transaction.state;
          },
        });

        const doc = state.doc.toString();
        expect(source).toBe(doc);
        const names: string[] = [];
        state.field(parsedField).tree.iterate({
          enter: (node) => {
            names.push(`${node.name}:${node.from}:${node.to}`);
          },
        });
        expect(names).toEqual(outline(doc));
        const { lines, tables } = state.field(structureField);
        expect(lines.length).toBe(state.doc.lines);
        for (const table of tables) {
          expect(table.to).toBeLessThanOrEqual(state.doc.length);
        }
      }
    }
  );

  it("never breaks the table when typing or deleting inside it", () => {
    for (let seed = 1; seed <= 80; seed++) {
      const pick = seeded(seed * 31);
      let state = EditorState.create({ doc: DOCUMENT, extensions: documentModel });
      for (let step = 0; step < 40; step++) {
        const [table] = state.field(structureField).tables;
        const anchor = table.from + 1 + pick(table.to - table.from);
        const head = pick(3) === 0 ? table.from + 1 + pick(table.to - table.from) : anchor;
        state = state.update({ selection: EditorSelection.single(anchor, head) }).state;
        const command = [typing(TYPED[pick(TYPED.length)]), plainDelete][pick(2)];
        command({
          state,
          dispatch: (transaction) => {
            state = transaction.state;
          },
        });
        const [kept] = state.field(structureField).tables;
        expect(kept?.header.cells.length).toBe(3);
        expect(kept?.body.length).toBe(2);
      }
    }
  });
});
