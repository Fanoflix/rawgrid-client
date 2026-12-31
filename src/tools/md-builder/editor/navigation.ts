import type { EditorState, SelectionRange } from "@codemirror/state";
import { EditorSelection, EditorState as State } from "@codemirror/state";
import type { Command, EditorView } from "@codemirror/view";

import type {
  DocumentStructure,
  StructureLine,
} from "@/tools/md-builder/editor/structure";
import { structureField } from "@/tools/md-builder/editor/structure";
import type {
  CellPosition,
  MarkdownTable,
  TableCell,
} from "@/tools/md-builder/lib/table-edit";
import { cellAt, positionInTable } from "@/tools/md-builder/lib/table-edit";

export interface TableSpot {
  table: MarkdownTable;
  position: CellPosition;
  cell: TableCell;
}

export function structureLineAt(state: EditorState, position: number) {
  return state.field(structureField).lines[state.doc.lineAt(position).number - 1];
}

export function tableAt(structure: DocumentStructure, position: number) {
  return (
    structure.tables.find((table) => position >= table.from && position <= table.to) ?? null
  );
}

export function tableSpotAt(state: EditorState, position: number): TableSpot | null {
  const table = tableAt(state.field(structureField), position);
  const cellPosition = table && positionInTable(table, position);
  const cell = table && cellPosition && cellAt(table, cellPosition);
  return cell ? { table, position: cellPosition, cell } : null;
}

export function clampToCell(cell: TableCell, position: number) {
  const end = cell.contentTo > cell.contentFrom ? cell.contentTo : cell.contentFrom;
  return Math.min(end, Math.max(cell.contentFrom, position));
}

function firstReachable(structure: DocumentStructure, from: number) {
  return structure.lines.slice(from).find((line) => line.isReachable && !line.isJoined);
}

function lastReachable(structure: DocumentStructure, from: number) {
  return structure.lines
    .slice(0, from + 1)
    .reverse()
    .find((line) => line.isReachable);
}

function startOfLine(state: EditorState, line: StructureLine) {
  if (line.kind !== "table") return line.contentStart;
  return tableSpotAt(state, line.from)?.cell.contentFrom ?? line.contentStart;
}

function endOfLine(state: EditorState, line: StructureLine) {
  if (line.kind !== "table") return line.to;
  const cell = tableSpotAt(state, line.to)?.cell;
  return cell ? clampToCell(cell, line.to) : line.to;
}

export function reachablePosition(state: EditorState, position: number, previous: number) {
  const structure = state.field(structureField);
  const index = state.doc.lineAt(position).number - 1;
  const line = structure.lines[index];
  const isForward = position >= previous;

  const table = line.kind === "table" ? tableAt(structure, position) : null;
  if (table) {
    const spot = tableSpotAt(state, position);
    const nearestRow = (isForward ? table.body[0] : null) ?? table.header;
    return spot ? clampToCell(spot.cell, position) : nearestRow.cells[0].contentFrom;
  }
  if (!line.isReachable) {
    const next = firstReachable(structure, index + 1);
    const before = lastReachable(structure, index - 1);
    const target = isForward ? (next ?? before) : (before ?? next);
    if (!target) return position;
    return target.from > position ? startOfLine(state, target) : endOfLine(state, target);
  }
  if (line.isJoined || position >= line.contentStart) return position;
  const isMovingBackOut = !isForward && previous === line.contentStart;
  const before = isMovingBackOut ? lastReachable(structure, index - 1) : undefined;
  return before ? endOfLine(state, before) : line.contentStart;
}

export const keepCursorReachable = State.transactionFilter.of((transaction) => {
  if (transaction.docChanged || !transaction.selection) return transaction;
  const { main } = transaction.selection;
  if (!main.empty || transaction.selection.ranges.length > 1) return transaction;
  const { startState } = transaction;
  const structure = startState.field(structureField);
  const spot = structure.rawSpot;
  const isOnSpotLine =
    spot !== null &&
    startState.doc.lineAt(spot).number === startState.doc.lineAt(main.head).number;
  if (isOnSpotLine && !tableAt(structure, main.head)) return transaction;
  const position = reachablePosition(startState, main.head, startState.selection.main.head);
  if (position === main.head) return transaction;
  return [transaction, { selection: EditorSelection.cursor(position), sequential: true }];
});

function caretAt(view: EditorView, x: number, y: number) {
  const caret = document.caretPositionFromPoint?.(x, y);
  if (!caret || !view.contentDOM.contains(caret.offsetNode)) return null;
  return view.posAtDOM(caret.offsetNode, caret.offset);
}

export function cellElementAt(view: EditorView, position: number) {
  const { node, offset } = view.domAtPos(position, 1);
  const inside = node.nodeType === Node.TEXT_NODE ? node : (node.childNodes[offset] ?? node);
  const start = inside instanceof HTMLElement ? inside : inside.parentElement;
  return start?.closest<HTMLElement>("th, td") ?? null;
}

export function cellFromElement(view: EditorView, element: HTMLElement): TableSpot | null {
  const [tableFrom, row, column] = (element.dataset.cell ?? "").split(":").map(Number);
  const table = view.state
    .field(structureField)
    .tables.find((candidate) => candidate.from === tableFrom);
  const position = { row, column };
  const cell = table && cellAt(table, position);
  return table && cell ? { table, position, cell } : null;
}

export function positionInCell(view: EditorView, element: HTMLElement, x: number, y: number) {
  const spot = cellFromElement(view, element);
  if (!spot) return null;
  const { left, right } = element.getBoundingClientRect();
  const isPastText = x >= right || x <= left;
  const caret = isPastText ? null : caretAt(view, x, y);
  const isInCell = caret !== null && caret >= spot.cell.from && caret <= spot.cell.to;
  if (isInCell) return clampToCell(spot.cell, caret);
  return x <= left + 4 ? spot.cell.contentFrom : clampToCell(spot.cell, spot.cell.contentTo);
}

function firstLineY(element: HTMLElement) {
  const style = getComputedStyle(element);
  const lineHeight = parseFloat(style.lineHeight) || element.clientHeight;
  return element.getBoundingClientRect().top + parseFloat(style.paddingTop) + lineHeight / 2;
}

function lastLineY(element: HTMLElement) {
  const style = getComputedStyle(element);
  const lineHeight = parseFloat(style.lineHeight) || element.clientHeight;
  return element.getBoundingClientRect().bottom - parseFloat(style.paddingBottom) - lineHeight / 2;
}

function moveWithinCell(view: EditorView, head: number, isForward: boolean) {
  const element = cellElementAt(view, head);
  const coords = view.coordsAtPos(head);
  if (!element || !coords) return null;
  const lineHeight = coords.bottom - coords.top;
  const y = isForward ? coords.bottom + lineHeight / 2 : coords.top - lineHeight / 2;
  const { top, bottom } = element.getBoundingClientRect();
  if (y <= top || y >= bottom) return null;
  const caret = caretAt(view, coords.left, y);
  const spot = cellFromElement(view, element);
  const isMoved =
    caret !== null && spot && caret >= spot.cell.contentFrom && caret <= spot.cell.contentTo && caret !== head;
  return isMoved ? caret : null;
}

function cellInNextRow(view: EditorView, head: number, isForward: boolean) {
  const element = cellElementAt(view, head);
  const spot = element && cellFromElement(view, element);
  const coords = view.coordsAtPos(head);
  if (!element || !spot || !coords) return null;
  const row = spot.position.row + (isForward ? 1 : -1);
  const target = cellAt(spot.table, { row, column: spot.position.column });
  if (!target) return null;
  const targetElement = cellElementAt(view, target.contentFrom);
  if (!targetElement) return target.contentFrom;
  const y = isForward ? firstLineY(targetElement) : lastLineY(targetElement);
  return positionInCell(view, targetElement, coords.left, y) ?? target.contentFrom;
}

function enterTableAt(view: EditorView, position: number, x: number, isForward: boolean) {
  const table = tableAt(view.state.field(structureField), position);
  if (!table) return position;
  const row = isForward ? -1 : table.body.length - 1;
  const cells = (row < 0 ? table.header : table.body[row]).cells;
  const elements = cells.map((cell) => cellElementAt(view, cell.contentFrom));
  const found = elements.find((element) => element && element.getBoundingClientRect().right > x);
  const element = found ?? elements[elements.length - 1];
  if (!element) return cells[0].contentFrom;
  const y = isForward ? firstLineY(element) : lastLineY(element);
  return positionInCell(view, element, x, y) ?? cells[0].contentFrom;
}

export function placeCursor(view: EditorView, position: number) {
  view.dispatch({
    selection: EditorSelection.cursor(position),
    scrollIntoView: true,
    userEvent: "select",
  });
}

function positionPastTable(view: EditorView, table: MarkdownTable, isForward: boolean) {
  const { lines } = view.state.field(structureField);
  const edge = view.state.doc.lineAt(isForward ? table.to : table.from).number - 1;
  const target = isForward
    ? lines.slice(edge + 1).find((line) => line.isReachable && !line.isJoined)
    : lines.slice(0, edge).reverse().find((line) => line.isReachable);
  if (!target) return null;
  return isForward ? target.contentStart : target.to;
}

function isUnreachable(state: EditorState, position: number) {
  const line = structureLineAt(state, position);
  return !line.isReachable;
}

export function addParagraphAfter(view: EditorView, position: number) {
  view.dispatch({
    changes: { from: position, insert: "\n\n" },
    selection: EditorSelection.cursor(position + 2),
    scrollIntoView: true,
    userEvent: "input",
  });
  return true;
}

export function moveCursorVertically(isForward: boolean): Command {
  return (view) => {
    const { state } = view;
    const { main } = state.selection;
    if (!main.empty) return false;
    const spot = tableSpotAt(state, main.head);
    if (spot) {
      const target =
        moveWithinCell(view, main.head, isForward) ??
        cellInNextRow(view, main.head, isForward) ??
        positionPastTable(view, spot.table, isForward);
      if (target === null) {
        return isForward ? addParagraphAfter(view, spot.table.to) : true;
      }
      placeCursor(view, target);
      return true;
    }
    let next: SelectionRange = view.moveVertically(main, isForward);
    while (isUnreachable(state, next.head)) {
      const further = view.moveVertically(next, isForward);
      if (further.head === next.head) break;
      next = further;
    }
    const x = view.coordsAtPos(main.head)?.left ?? 0;
    const isStuck = next.head === main.head || isUnreachable(state, next.head);
    const isLeavingCode = structureLineAt(state, main.head).classes.includes("md-code");
    if (isStuck && isForward && isLeavingCode) return leaveBlockBelow(view, main.head);
    const head = enterTableAt(view, next.head, x, isForward);
    view.dispatch({
      selection:
        head === next.head
          ? EditorSelection.create([next])
          : EditorSelection.cursor(head),
      scrollIntoView: true,
      userEvent: "select",
    });
    return true;
  };
}

function leaveBlockBelow(view: EditorView, head: number) {
  const { lines } = view.state.field(structureField);
  let index = view.state.doc.lineAt(head).number - 1;
  while (lines[index + 1]?.classes.includes("md-code")) index += 1;
  return addParagraphAfter(view, lines[index].to);
}

function edgesAt(state: EditorState, position: number) {
  const spot = tableSpotAt(state, position);
  if (spot) {
    const { contentFrom, contentTo } = spot.cell;
    return { start: contentFrom, end: clampToCell(spot.cell, contentTo) };
  }
  const line = structureLineAt(state, position);
  return line.classes.includes("md-code") ? { start: line.contentStart, end: line.to } : null;
}

export function moveToEdge(isForward: boolean, isExtending = false): Command {
  return (view) => {
    const { main } = view.state.selection;
    const edges = edgesAt(view.state, main.head);
    if (!edges) return false;
    const head = isForward ? edges.end : edges.start;
    view.dispatch({
      selection: isExtending
        ? EditorSelection.single(main.anchor, head)
        : EditorSelection.cursor(head),
      scrollIntoView: true,
      userEvent: "select",
    });
    return true;
  };
}

export function moveCursorHorizontally(isForward: boolean): Command {
  return (view) => {
    const { state } = view;
    const { main } = state.selection;
    const spot = main.empty ? tableSpotAt(state, main.head) : null;
    if (!spot) return false;
    const { cell, table, position } = spot;
    const isAtEdge = isForward ? main.head >= cell.contentTo : main.head <= cell.contentFrom;
    if (!isAtEdge) return false;
    const width = table.header.cells.length;
    const index = (position.row + 1) * width + position.column + (isForward ? 1 : -1);
    const target = { row: Math.floor(index / width) - 1, column: ((index % width) + width) % width };
    const neighbour = index < 0 ? null : cellAt(table, target);
    const outside = neighbour ? null : positionPastTable(view, table, isForward);
    if (neighbour) placeCursor(view, isForward ? neighbour.contentFrom : neighbour.contentTo);
    else if (outside !== null) placeCursor(view, outside);
    return true;
  };
}
