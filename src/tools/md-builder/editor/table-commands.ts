import type {
  ChangeSet,
  ChangeSpec,
  EditorState,
  StateCommand,
  Transaction,
  TransactionSpec,
} from "@codemirror/state";
import {
  EditorSelection,
  EditorState as State,
  Transaction as TransactionClass,
} from "@codemirror/state";

import {
  commentsField,
  placeComments,
} from "@/tools/md-builder/editor/annotations";
import type { TableSpot } from "@/tools/md-builder/editor/navigation";
import {
  clampToCell,
  tableSpotAt,
} from "@/tools/md-builder/editor/navigation";
import {
  externalSync,
  structuralEdit,
} from "@/tools/md-builder/editor/steps";
import { structureField } from "@/tools/md-builder/editor/structure";
import type {
  CellPosition,
  ColumnAlign,
  MarkdownTable,
  TableCell,
  TableChange,
} from "@/tools/md-builder/lib/table-edit";
import {
  alignColumn,
  cellAt,
  cellText,
  deleteColumn,
  deleteRow,
  HEADER_ROW,
  insertColumn,
  insertRow,
  moveColumn,
  moveRow,
  nextCell,
  parseTable,
  rowAt,
} from "@/tools/md-builder/lib/table-edit";

export type TableAction =
  | { kind: "insert-row"; side: "above" | "below" }
  | { kind: "delete-row" }
  | { kind: "move-row"; step: 1 | -1 }
  | { kind: "insert-column"; side: "left" | "right" }
  | { kind: "delete-column" }
  | { kind: "move-column"; step: 1 | -1 }
  | { kind: "align"; align: ColumnAlign }
  | { kind: "delete-table" };

type Target = Parameters<StateCommand>[0];

function cursorSpot(state: EditorState) {
  const { main } = state.selection;
  return main.empty && state.selection.ranges.length === 1 ? tableSpotAt(state, main.head) : null;
}

function cellCursor(source: string, tableFrom: number, tableTo: number, target: CellPosition) {
  const table = parseTable(source, tableFrom, tableTo);
  const cell = table && cellAt(table, target);
  return cell ? cell.contentTo : tableFrom;
}

function movedComments(state: EditorState, change: TableChange) {
  const moves = change.moves ?? [];
  if (!moves.length) return [];
  const { marks } = state.field(commentsField).comments;
  const moved = marks.flatMap((mark) => {
    const move = moves.find((candidate) => mark.start >= candidate.from && mark.end <= candidate.to);
    if (!move) return [];
    const shift = move.target - move.from;
    return [{ ...mark, start: mark.start + shift, end: mark.end + shift }];
  });
  return moved.length ? [placeComments.of(moved)] : [];
}

export function tableTransaction(
  state: EditorState,
  table: MarkdownTable,
  change: TableChange,
  userEvent: string
): Transaction {
  const changes = state.changes(change.changes);
  const source = changes.apply(state.doc).toString();
  const cursor = cellCursor(source, table.from, changes.mapPos(table.to, 1), change.target);
  return state.update({
    changes,
    selection: EditorSelection.cursor(cursor),
    effects: movedComments(state, change),
    annotations: structuralEdit.of(true),
    scrollIntoView: true,
    userEvent,
  });
}

function goToCell(target: Target, { table }: TableSpot, position: CellPosition) {
  const cell = cellAt(table, position);
  if (!cell) return;
  target.dispatch(
    target.state.update({
      selection: EditorSelection.cursor(cell.contentTo),
      scrollIntoView: true,
      userEvent: "select",
    })
  );
}

function removeTable(state: EditorState, table: MarkdownTable): Transaction {
  const { lines } = state.field(structureField);
  const last = state.doc.lineAt(table.to).number - 1;
  const next = lines.slice(last + 1).find((line) => line.kind !== "gap" && line.kind !== "collapsed");
  return state.update({
    changes: { from: table.from, to: next ? next.from : table.to },
    selection: EditorSelection.cursor(table.from),
    annotations: structuralEdit.of(true),
    scrollIntoView: true,
    userEvent: "delete.table",
  });
}

function tableChangeFor(state: EditorState, spot: TableSpot, action: TableAction): TableChange | null {
  const { table, position } = spot;
  const source = state.doc.toString();
  switch (action.kind) {
    case "insert-row": {
      const after = action.side === "below" ? position.row : Math.max(HEADER_ROW, position.row - 1);
      const change = insertRow(table, after);
      return { ...change, target: { ...change.target, column: position.column } };
    }
    case "delete-row":
      return deleteRow(table, position);
    case "move-row":
      return moveRow(source, table, position, action.step);
    case "insert-column":
      return insertColumn(table, position.row, position.column + (action.side === "right" ? 1 : 0));
    case "delete-column":
      return deleteColumn(table, position);
    case "move-column":
      return moveColumn(source, table, position, action.step);
    case "align":
      return alignColumn(table, position, action.align);
    default:
      return null;
  }
}

export function runTableAction(action: TableAction): StateCommand {
  return (target) => {
    const { state } = target;
    const spot = tableSpotAt(state, state.selection.main.head);
    if (!spot) return false;
    if (action.kind === "delete-table") {
      target.dispatch(removeTable(state, spot.table));
      return true;
    }
    const change = tableChangeFor(state, spot, action);
    if (change) target.dispatch(tableTransaction(state, spot.table, change, "input.table"));
    return true;
  };
}

function isRowEmpty(table: MarkdownTable, row: number) {
  return rowAt(table, row).cells.every((cell) => cell.contentFrom === cell.contentTo);
}

export function goToNextCell(step: 1 | -1): StateCommand {
  return (target) => {
    const spot = tableSpotAt(target.state, target.state.selection.main.head);
    if (!spot) return false;
    const next = nextCell(spot.table, spot.position, step);
    if (next) goToCell(target, spot, next);
    else if (step === 1) {
      const change = insertRow(spot.table, spot.table.body.length - 1);
      target.dispatch(tableTransaction(target.state, spot.table, change, "input.table"));
    }
    return true;
  };
}

function leaveTable(target: Target, spot: TableSpot) {
  const { state } = target;
  const row = rowAt(spot.table, spot.position.row);
  const from = row.from - row.prefix.length - 1;
  target.dispatch(
    state.update({
      changes: { from, to: row.to, insert: "\n\n" },
      selection: EditorSelection.cursor(from + 2),
      annotations: structuralEdit.of(true),
      scrollIntoView: true,
      userEvent: "input",
    })
  );
}

export const goToCellBelow: StateCommand = (target) => {
  const spot = tableSpotAt(target.state, target.state.selection.main.head);
  if (!spot) return false;
  const { table, position } = spot;
  const isLastRow = position.row === table.body.length - 1;
  if (!isLastRow) {
    goToCell(target, spot, { row: position.row + 1, column: position.column });
    return true;
  }
  if (position.row >= 0 && isRowEmpty(table, position.row)) {
    leaveTable(target, spot);
    return true;
  }
  const change = insertRow(table, position.row);
  const kept = { ...change, target: { ...change.target, column: position.column } };
  target.dispatch(tableTransaction(target.state, table, kept, "input.table"));
  return true;
};

export const breakLineInCell: StateCommand = (target) => {
  const { state } = target;
  const spot = tableSpotAt(state, state.selection.main.head);
  if (!spot) return false;
  target.dispatch(state.update(state.replaceSelection("<br>"), { userEvent: "input", scrollIntoView: true }));
  return true;
};

export const deleteBackwardInCell: StateCommand = (target) => {
  const { state } = target;
  const spot = cursorSpot(state);
  if (!spot || state.selection.main.head > spot.cell.contentFrom) return false;
  const { table, position } = spot;
  const isTableEmpty = [HEADER_ROW, ...table.body.keys()].every((row) => isRowEmpty(table, row));
  if (isTableEmpty) {
    target.dispatch(removeTable(state, table));
    return true;
  }
  const isEmptyRow = position.row !== HEADER_ROW && isRowEmpty(table, position.row);
  const change = isEmptyRow ? deleteRow(table, position) : null;
  const previous = nextCell(table, position, -1);
  if (change && position.column === 0) {
    const width = table.header.cells.length;
    const target_ = { row: position.row - 1, column: width - 1 };
    target.dispatch(tableTransaction(state, table, { ...change, target: target_ }, "delete.table"));
  } else if (previous) goToCell(target, spot, previous);
  return true;
};

export const deleteForwardInCell: StateCommand = ({ state }) => {
  const spot = cursorSpot(state);
  return spot !== null && state.selection.main.head >= spot.cell.contentTo;
};

export const selectCell: StateCommand = (target) => {
  const { state } = target;
  const { main } = state.selection;
  const spot = tableSpotAt(state, main.from);
  if (!spot || main.to > spot.cell.to) return false;
  const { contentFrom, contentTo } = spot.cell;
  const isWholeCell = main.from === contentFrom && main.to === contentTo;
  if (isWholeCell || contentFrom === contentTo) return false;
  target.dispatch(state.update({ selection: EditorSelection.range(contentFrom, contentTo), userEvent: "select" }));
  return true;
};

function isInsideCell(spot: TableSpot | null, from: number, to: number) {
  return (
    spot !== null &&
    from >= spot.cell.contentFrom &&
    to <= Math.max(spot.cell.innerTo, spot.cell.contentFrom)
  );
}

interface GuardedEdit {
  changes: ChangeSpec[];
  cursorFrom: number;
  insertedLength: number;
}

function missingEscapes(text: string) {
  const positions: number[] = [];
  let isEscaped = false;
  text.split("").forEach((character, index) => {
    if (character === "|" && !isEscaped) positions.push(index);
    isEscaped = character === "\\" && !isEscaped;
  });
  return isEscaped ? [...positions, text.length] : positions;
}

function editInsideCell(state: EditorState, cell: TableCell, from: number, to: number, insert: string): GuardedEdit {
  const { contentFrom, innerTo } = cell;
  const isPipeAlreadyEscaped =
    insert === "|" && missingEscapes(state.sliceDoc(contentFrom, from)).at(-1) === from - contentFrom;
  const text = insert && !isPipeAlreadyEscaped ? inlineCellText(insert) : insert;
  const before = state.sliceDoc(contentFrom, from);
  const after = state.sliceDoc(to, Math.max(to, innerTo));
  let safeText = text;
  const escapes: ChangeSpec[] = [];
  for (const index of missingEscapes(before + text + after).reverse()) {
    if (index < before.length) escapes.push({ from: contentFrom + index, insert: "\\" });
    else if (index < before.length + text.length) {
      const at = index - before.length;
      safeText = `${safeText.slice(0, at)}\\${safeText.slice(at)}`;
    } else escapes.push({ from: to + index - before.length - text.length, insert: "\\" });
  }
  return {
    changes: [{ from, to, insert: safeText }, ...escapes],
    cursorFrom: from,
    insertedLength: safeText.length,
  };
}

function changeAroundTables(state: EditorState, from: number, to: number, insert: string): GuardedEdit {
  const spot = tableSpotAt(state, from);
  if (spot && isInsideCell(spot, from, to)) return editInsideCell(state, spot.cell, from, to, insert);
  const partial = state
    .field(structureField)
    .tables.filter((table) => from <= table.to && to >= table.from && !(from <= table.from && to >= table.to));
  if (!partial.length) {
    return { changes: [{ from, to, insert }], cursorFrom: from, insertedLength: insert.length };
  }
  const changes: ChangeSpec[] = [];
  let edited: GuardedEdit | null = null;
  let outsideFrom = from;
  for (const table of partial) {
    if (table.from > outsideFrom) changes.push({ from: outsideFrom, to: Math.max(outsideFrom, table.from - 1) });
    for (const cell of [table.header, ...table.body].flatMap((row) => row.cells)) {
      const start = clampToCell(cell, from);
      const end = clampToCell(cell, to);
      if (cell === spot?.cell) edited = editInsideCell(state, cell, start, end, insert);
      else if (end > start) changes.push(...editInsideCell(state, cell, start, end, "").changes);
    }
    outsideFrom = Math.max(outsideFrom, table.to + 1);
  }
  if (to > outsideFrom) changes.push({ from: outsideFrom, to });
  if (edited) return { ...edited, changes: [...edited.changes, ...changes] };
  if (insert) changes.push({ from, insert });
  return { changes, cursorFrom: from, insertedLength: insert.length };
}

function inlineCellText(insert: string) {
  const isTyped = insert.trim() === "" && !insert.includes("\n");
  if (isTyped) return insert;
  const lead = /^ */.exec(insert)?.[0] ?? "";
  const tail = / *$/.exec(insert)?.[0] ?? "";
  return `${lead}${cellText(insert)}${tail}`;
}

function isSameChange(first: ChangeSet, second: ChangeSet) {
  return JSON.stringify(first.toJSON()) === JSON.stringify(second.toJSON());
}

export const guardTables = State.transactionFilter.of((transaction): TransactionSpec | readonly TransactionSpec[] => {
  if (!transaction.docChanged) return transaction;
  const isTrusted =
    transaction.annotation(structuralEdit) === true ||
    transaction.annotation(externalSync) === true ||
    transaction.isUserEvent("undo") ||
    transaction.isUserEvent("redo") ||
    transaction.annotation(TransactionClass.addToHistory) === false;
  const { startState } = transaction;
  const { tables } = startState.field(structureField);
  if (isTrusted || !tables.length) return transaction;
  const guarded: GuardedEdit[] = [];
  let isTouchingTable = false;
  transaction.changes.iterChanges((from, to, _fromB, _toB, inserted) => {
    const touches = tables.some((table) => from <= table.to && to >= table.from);
    isTouchingTable ||= touches;
    const insert = inserted.toString();
    guarded.push(
      touches
        ? changeAroundTables(startState, from, to, insert)
        : { changes: [{ from, to, insert }], cursorFrom: from, insertedLength: insert.length }
    );
  });
  if (!isTouchingTable) return transaction;
  const changes = startState.changes(guarded.flatMap((edit) => edit.changes));
  if (isSameChange(changes, transaction.changes)) return transaction;
  const last = guarded.filter((edit) => edit.insertedLength > 0).at(-1) ?? guarded[0];
  return {
    changes,
    selection: EditorSelection.cursor(changes.mapPos(last.cursorFrom, -1) + last.insertedLength),
    scrollIntoView: true,
    userEvent: transaction.annotation(TransactionClass.userEvent),
  };
});
