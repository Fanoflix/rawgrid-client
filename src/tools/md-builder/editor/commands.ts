import type { SyntaxNode } from "@lezer/common";
import type {
  EditorState,
  StateCommand,
  TransactionSpec,
} from "@codemirror/state";
import { EditorSelection } from "@codemirror/state";

import {
  enclosingNode,
  parsedField,
} from "@/tools/md-builder/editor/markdown-state";
import {
  isNestedItem,
  listItemAt,
  removeListMarker,
  renumberLists,
  shiftSelectedItems,
  splitListItem,
  trimmedSplit,
} from "@/tools/md-builder/editor/lists";
import { structureLineAt, tableSpotAt } from "@/tools/md-builder/editor/navigation";
import type { Step } from "@/tools/md-builder/editor/steps";
import { runSteps } from "@/tools/md-builder/editor/steps";
import type { StructureLine } from "@/tools/md-builder/editor/structure";
import { structureField } from "@/tools/md-builder/editor/structure";
import {
  cellAt,
  HEADER_ROW,
  insertRow,
  parseTable,
} from "@/tools/md-builder/lib/table-edit";

const CONTAINERS = new Set(["ListItem", "Blockquote"]);
const TABLE_START_PATTERN = /^\|(?:[^|]*\|){2,}\s*$/;
const JOINABLE_KINDS = new Set(["text", "heading", "empty"]);
const CODE_INDENT = "  ";

function dispatchSteps(
  target: Parameters<StateCommand>[0],
  steps: Step[],
  userEvent: string
) {
  const transaction = runSteps(target.state, steps, userEvent);
  if (transaction) target.dispatch(transaction);
  return true;
}

function lineIndexAt(state: EditorState, position: number) {
  return state.doc.lineAt(position).number - 1;
}

function containerPrefix(state: EditorState, line: StructureLine) {
  const end = line.marker && line.marker.checkAt >= 0 ? line.marker.checkAt - 1 : line.contentStart;
  const prefix = state.sliceDoc(line.from, Math.min(end, line.contentStart));
  return line.marker ? prefix.replace(/[^>\s]/g, " ") : prefix;
}

function blockFirstLine(state: EditorState, position: number) {
  const { lines } = state.field(structureField);
  let index = lineIndexAt(state, position);
  while (lines[index].isJoined && index > 0) index -= 1;
  return lines[index];
}

function insertAt(from: number, to: number, insert: string, cursor: number): TransactionSpec {
  return { changes: { from, to, insert }, selection: EditorSelection.cursor(cursor) };
}

const deleteSelection: Step = (state) => {
  const { main } = state.selection;
  if (main.empty) return null;
  return { changes: { from: main.from, to: main.to }, selection: EditorSelection.cursor(main.from) };
};

function splitCode(state: EditorState, head: number): TransactionSpec {
  const { lines } = state.field(structureField);
  const index = lineIndexAt(state, head);
  const line = lines[index];
  if (line.kind === "fence-open") {
    const next = lines[index + 1];
    const isEmptyCode =
      next?.kind === "code" && lines[index + 2]?.kind === "fence-close" && next.contentStart >= next.to;
    if (isEmptyCode) return { selection: EditorSelection.cursor(next.to) };
    const prefix = containerPrefix(state, line);
    const fence = /^[`~]+/.exec(state.sliceDoc(line.contentStart, line.to))?.[0] ?? "```";
    const node = enclosingNode(state, line.contentStart + 1, new Set(["FencedCode"]));
    const isOpen = !node || node.getChildren("CodeMark").length < 2;
    const closing = isOpen ? `\n${prefix}${fence}` : "";
    return insertAt(line.to, line.to, `\n${prefix}${closing}`, line.to + 1 + prefix.length);
  }
  const container = state.sliceDoc(line.from, line.contentStart);
  const indent = /^[ \t]*/.exec(state.sliceDoc(line.contentStart, head))?.[0] ?? "";
  const insert = `\n${container}${indent}`;
  return insertAt(head, head, insert, head + insert.length);
}

function headingTextStart(state: EditorState, line: StructureLine) {
  const text = state.sliceDoc(line.contentStart, line.to);
  return line.contentStart + (/^#{1,6}[ \t]*/.exec(text)?.[0].length ?? 0);
}

function splitTypedTable(state: EditorState, head: number): TransactionSpec | null {
  const node = enclosingNode(state, head, new Set(["Table"]));
  const table = node && parseTable(state.doc.toString(), node.from, node.to);
  if (!table || head < table.delimiter.from || head > table.delimiter.to) return null;
  const first = cellAt(table, { row: 0, column: 0 });
  if (first) return { selection: EditorSelection.cursor(first.contentFrom) };
  const { changes } = insertRow(table, HEADER_ROW);
  return { changes, selection: EditorSelection.cursor(changes[0].from + changes[0].insert.length - rowTailLength(table.header.cells.length)) };
}

function rowTailLength(columns: number) {
  return columns * 3 - 1;
}

function startTable(state: EditorState, line: StructureLine): TransactionSpec {
  const columns = (state.sliceDoc(line.contentStart, line.to).match(/(?<!\\)\|/g)?.length ?? 2) - 1;
  const delimiter = `|${" --- |".repeat(columns)}`;
  const row = `|${"  |".repeat(columns)}`;
  const insert = `\n${delimiter}\n${row}`;
  return insertAt(line.to, line.to, insert, line.to + insert.length - rowTailLength(columns));
}

function leaveQuote(state: EditorState, line: StructureLine): TransactionSpec {
  const { lines } = state.field(structureField);
  let index = lineIndexAt(state, line.from) - 1;
  while (index >= 0 && lines[index].contentStart >= lines[index].to && lines[index].quoteDepth) index -= 1;
  const from = index >= 0 ? lines[index].to : 0;
  const insert = index >= 0 ? "\n\n" : "";
  return insertAt(from, line.to, insert, from + insert.length);
}

function splitProse(state: EditorState, head: number): TransactionSpec {
  const line = structureLineAt(state, head);
  const first = blockFirstLine(state, head);
  const prefix = containerPrefix(state, first);
  if (line.kind === "heading" && head <= headingTextStart(state, line) && head < line.to) {
    const insert = `\n${prefix.trimEnd()}\n${prefix}`;
    return {
      changes: { from: line.contentStart, insert },
      selection: EditorSelection.cursor(head + insert.length),
    };
  }
  if (line.kind === "empty") {
    const insert = `\n${prefix}`;
    return insertAt(head, head, insert, head + insert.length);
  }
  const { from, to } = trimmedSplit(state, head);
  const insert = `\n${prefix.trimEnd()}\n${prefix}`;
  return insertAt(from, to, insert, from + insert.length);
}

const splitAtCursor: Step = (state) => {
  const { head } = state.selection.main;
  const line = structureLineAt(state, head);
  if (line.kind === "code" || line.kind === "fence-open" || line.kind === "fence-close") {
    return splitCode(state, head);
  }
  if (line.kind === "raw") {
    return splitTypedTable(state, head) ?? insertAt(head, head, "\n", head + 1);
  }
  const container = enclosingNode(state, head, CONTAINERS);
  const isPlain = !container && line.kind === "text" && head === line.to;
  if (isPlain && TABLE_START_PATTERN.test(state.sliceDoc(line.contentStart, line.to))) {
    return startTable(state, line);
  }
  if (container?.name === "ListItem" && line.kind !== "heading") {
    return splitInList(state, container, line);
  }
  if (container?.name === "Blockquote" && line.kind === "empty") return leaveQuote(state, line);
  return splitProse(state, head);
};

function splitInList(state: EditorState, item: SyntaxNode, line: StructureLine) {
  const isEmpty = line.marker !== null && !state.sliceDoc(line.contentStart, line.to).trim();
  if (!isEmpty) return splitListItem(item)(state);
  return isNestedItem(item) ? shiftSelectedItems("out")(state) : removeListMarker(item)(state);
}

export const splitBlock: StateCommand = (target) => {
  if (target.state.selection.ranges.length > 1) return false;
  return dispatchSteps(target, [deleteSelection, splitAtCursor, renumberLists], "input");
};

const breakLine: Step = (state) => {
  const { head } = state.selection.main;
  const line = structureLineAt(state, head);
  if (!JOINABLE_KINDS.has(line.kind) || line.kind !== "text") return splitAtCursor(state);
  const prefix = containerPrefix(state, blockFirstLine(state, head));
  const { from, to } = trimmedSplit(state, head);
  const insert = `\\\n${prefix}`;
  return insertAt(from, to, insert, from + insert.length);
};

export const insertLineBreak: StateCommand = (target) => {
  if (target.state.selection.ranges.length > 1) return false;
  return dispatchSteps(target, [deleteSelection, breakLine], "input");
};

function blockAbove(state: EditorState, position: number) {
  const { lines } = state.field(structureField);
  return lines
    .slice(0, lineIndexAt(state, position))
    .reverse()
    .find((line) => line.isReachable);
}

function blockBelow(state: EditorState, position: number) {
  const { lines } = state.field(structureField);
  return lines
    .slice(lineIndexAt(state, position) + 1)
    .find((line) => line.isReachable && !line.isJoined);
}

function lastPositionOf(state: EditorState, line: StructureLine) {
  return tableSpotAt(state, line.to)?.cell.contentTo ?? line.to;
}

function deleteCodeBlock(state: EditorState, line: StructureLine): TransactionSpec | null {
  const { lines } = state.field(structureField);
  let first = lineIndexAt(state, line.from);
  let last = first;
  while (lines[first].kind !== "fence-open" && first > 0) first -= 1;
  while (lines[last].kind !== "fence-close" && last < lines.length - 1) last += 1;
  const code = lines.slice(first + 1, last);
  if (code.some((codeLine) => codeLine.contentStart < codeLine.to)) return null;
  return insertAt(lines[first].contentStart, lines[last].to, "", lines[first].contentStart);
}

function unquote(state: EditorState, line: StructureLine): TransactionSpec {
  const { lines } = state.field(structureField);
  const start = lineIndexAt(state, line.from);
  let end = start;
  while (lines[end + 1]?.isJoined) end += 1;
  const changes = lines.slice(start, end + 1).flatMap((quoted) => {
    const text = state.sliceDoc(quoted.from, quoted.to);
    const mark = />[ \t]?/.exec(text);
    if (!mark) return [];
    const from = quoted.from + mark.index;
    return [{ from, to: from + mark[0].length }];
  });
  return { changes };
}

function deleteEmptyLine(state: EditorState, line: StructureLine): TransactionSpec {
  const above = blockAbove(state, line.from);
  const below = blockBelow(state, line.from);
  if (!above) {
    const end = below ? below.from : line.to;
    return insertAt(line.from, end, "", line.from);
  }
  const cursor = lastPositionOf(state, above);
  const isAboveEmpty = above.kind === "empty";
  const isLastEmpty = below?.kind !== "empty" && !isAboveEmpty;
  if (!isLastEmpty) return insertAt(line.from - 1, line.to, "", isAboveEmpty ? above.to : cursor);
  const insert = below ? "\n\n" : "";
  return insertAt(above.to, below ? below.from : line.to, insert, cursor);
}

function joinWithAbove(state: EditorState, line: StructureLine): TransactionSpec | null {
  const above = blockAbove(state, line.from);
  if (!above) return null;
  if (above.kind === "rule") {
    return insertAt(above.contentStart, line.from, "", above.contentStart);
  }
  if (above.kind === "empty") return insertAt(above.from, line.from, "", above.from);
  if (!JOINABLE_KINDS.has(above.kind)) {
    return { selection: EditorSelection.cursor(lastPositionOf(state, above)) };
  }
  const from = above.contentStart >= above.to ? above.contentStart : above.to;
  const start = line.kind === "heading" ? headingTextStart(state, line) : line.contentStart;
  return insertAt(from, start, "", from);
}

const deleteBefore: Step = (state) => {
  const { head } = state.selection.main;
  const line = structureLineAt(state, head);
  if (line.kind === "heading" && head === headingTextStart(state, line) && head > line.contentStart) {
    return insertAt(line.contentStart, head, "", line.contentStart);
  }
  if (line.marker) {
    const item = listItemAt(state, line.contentStart);
    if (!item) return null;
    return isNestedItem(item) ? shiftSelectedItems("out")(state) : removeListMarker(item)(state);
  }
  if (line.kind === "code") return deleteCodeBlock(state, line);
  if (line.kind === "fence-open") return deleteCodeBlock(state, line);
  if (line.kind === "empty" && line.quoteDepth === 0) return deleteEmptyLine(state, line);
  if (line.quoteDepth > 0) return unquote(state, line);
  return joinWithAbove(state, line);
};

function ownsBackspace(state: EditorState, head: number) {
  const line = structureLineAt(state, head);
  if (line.isJoined || line.kind === "raw" || line.kind === "table") return false;
  if (line.kind === "code") {
    const above = state.field(structureField).lines[lineIndexAt(state, head) - 1];
    return head <= line.contentStart && above?.kind === "fence-open";
  }
  if (line.kind === "fence-open") {
    const fence = /^[`~]+/.exec(state.sliceDoc(line.contentStart, line.to))?.[0].length ?? 0;
    return head <= line.contentStart + fence;
  }
  if (line.kind === "heading" && head === headingTextStart(state, line)) return true;
  return head <= line.contentStart;
}

export const deleteBackward: StateCommand = (target) => {
  const { main, ranges } = target.state.selection;
  if (!main.empty || ranges.length > 1 || !ownsBackspace(target.state, main.head)) return false;
  return dispatchSteps(target, [deleteBefore, renumberLists], "delete.backward");
};

const deleteAfter: Step = (state) => {
  const { head } = state.selection.main;
  const line = structureLineAt(state, head);
  const below = blockBelow(state, head);
  if (!below) return null;
  if (line.kind === "empty") return insertAt(head, below.from, "", head);
  if (below.kind === "rule") {
    const next = blockBelow(state, below.from);
    return insertAt(below.from, next ? next.from : below.to, "", head);
  }
  if (!JOINABLE_KINDS.has(below.kind)) return null;
  const start = below.kind === "heading" ? headingTextStart(state, below) : below.contentStart;
  return insertAt(head, start, "", head);
};

export const deleteForward: StateCommand = (target) => {
  const { main, ranges } = target.state.selection;
  const { state } = target;
  if (!main.empty || ranges.length > 1) return false;
  const line = structureLineAt(state, main.head);
  const next = state.field(structureField).lines[lineIndexAt(state, main.head) + 1];
  const isAtBlockEnd = main.head === line.to && next !== undefined && !next.isJoined;
  if (!isAtBlockEnd || !JOINABLE_KINDS.has(line.kind)) return false;
  return dispatchSteps(target, [deleteAfter, renumberLists], "delete.forward");
};

function codeLinesSelected(state: EditorState) {
  const { main } = state.selection;
  const first = lineIndexAt(state, main.from);
  const last = lineIndexAt(state, main.to);
  const lines = state.field(structureField).lines.slice(first, last + 1);
  return lines.every((line) => line.kind === "code") ? lines : [];
}

export const indent: StateCommand = (target) => {
  const { state } = target;
  if (listItemAt(state, state.selection.main.from)) {
    return dispatchSteps(target, [shiftSelectedItems("in"), renumberLists], "input.indent");
  }
  const code = codeLinesSelected(state);
  if (!code.length) return false;
  if (state.selection.main.empty) {
    target.dispatch(state.update(state.replaceSelection(CODE_INDENT), { userEvent: "input.indent" }));
    return true;
  }
  target.dispatch(
    state.update({
      changes: code.map((line) => ({ from: line.contentStart, insert: CODE_INDENT })),
      userEvent: "input.indent",
    })
  );
  return true;
};

export const outdent: StateCommand = (target) => {
  const { state } = target;
  if (listItemAt(state, state.selection.main.from)) {
    return dispatchSteps(target, [shiftSelectedItems("out"), renumberLists], "delete.dedent");
  }
  const code = codeLinesSelected(state);
  if (!code.length) return false;
  const changes = code.flatMap((line) => {
    const spaces = /^ {1,2}/.exec(state.sliceDoc(line.contentStart, line.to))?.[0].length ?? 0;
    return spaces ? [{ from: line.contentStart, to: line.contentStart + spaces }] : [];
  });
  if (changes.length) target.dispatch(state.update({ changes, userEvent: "delete.dedent" }));
  return true;
};

const FORMATS = {
  bold: { mark: "**", node: "StrongEmphasis", syntax: "EmphasisMark" },
  italic: { mark: "*", node: "Emphasis", syntax: "EmphasisMark" },
  code: { mark: "`", node: "InlineCode", syntax: "CodeMark" },
  strike: { mark: "~~", node: "Strikethrough", syntax: "StrikethroughMark" },
} as const;

export type InlineFormat = keyof typeof FORMATS;

function formattedNode(state: EditorState, from: number, to: number, name: string) {
  let found: SyntaxNode | null = null;
  state.field(parsedField).tree.iterate({
    from,
    to,
    enter(node) {
      if (node.name === name && node.from <= from && node.to >= to) found = node.node;
    },
  });
  return found as SyntaxNode | null;
}

function wordAround(state: EditorState, position: number) {
  const word = state.wordAt(position);
  return word ? { from: word.from, to: word.to } : { from: position, to: position };
}

function formatSegments(state: EditorState) {
  const { main } = state.selection;
  if (main.empty) return [wordAround(state, main.head)];
  const { lines } = state.field(structureField);
  const first = lineIndexAt(state, main.from);
  const last = lineIndexAt(state, main.to);
  return lines.slice(first, last + 1).flatMap((line) => {
    if (!JOINABLE_KINDS.has(line.kind)) return [];
    const start = line.kind === "heading" ? headingTextStart(state, line) : line.contentStart;
    const from = Math.max(start, main.from);
    const to = Math.min(line.to, main.to);
    const text = state.sliceDoc(from, to);
    if (!text.trim()) return [];
    return [
      {
        from: from + text.length - text.trimStart().length,
        to: to - (text.length - text.trimEnd().length),
      },
    ];
  });
}

export function toggleFormat(format: InlineFormat): StateCommand {
  return ({ state, dispatch }) => {
    const { mark, node, syntax } = FORMATS[format];
    const { main } = state.selection;
    const spot = tableSpotAt(state, main.from);
    const isInOneCell = spot !== null && main.to <= spot.cell.to;
    const segments = isInOneCell
      ? [main.empty ? wordAround(state, main.head) : { from: main.from, to: main.to }]
      : formatSegments(state);
    if (!segments.length) return true;
    const formatted = segments.map(({ from, to }) => formattedNode(state, from, to, node));
    if (formatted.every((found) => found !== null)) {
      const changes = formatted.flatMap((found) =>
        found.getChildren(syntax).map((child) => ({ from: child.from, to: child.to }))
      );
      dispatch(state.update({ changes, userEvent: "input.format" }));
      return true;
    }
    const changes = state.changes(
      segments.flatMap(({ from, to }) => [
        { from, insert: mark },
        { from: to, insert: mark },
      ])
    );
    const isBare = segments.length === 1 && segments[0].from === segments[0].to;
    const selection = isBare
      ? EditorSelection.cursor(segments[0].from + mark.length)
      : EditorSelection.range(changes.mapPos(main.anchor, main.anchor <= main.head ? 1 : -1), changes.mapPos(main.head, main.anchor <= main.head ? -1 : 1));
    const cursor = main.empty && !isBare ? EditorSelection.cursor(changes.mapPos(main.head, -1)) : selection;
    dispatch(state.update({ changes, selection: cursor, userEvent: "input.format" }));
    return true;
  };
}
