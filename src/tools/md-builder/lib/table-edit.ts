export type ColumnAlign = "left" | "center" | "right" | "none";

export interface TextChange {
  from: number;
  to: number;
  insert: string;
}

export interface TableCell {
  from: number;
  to: number;
  innerFrom: number;
  innerTo: number;
  contentFrom: number;
  contentTo: number;
}

export interface TableRow {
  from: number;
  to: number;
  prefix: string;
  cells: TableCell[];
}

export interface MarkdownTable {
  from: number;
  to: number;
  header: TableRow;
  delimiter: TableRow;
  body: TableRow[];
  aligns: ColumnAlign[];
}

export interface CellPosition {
  row: number;
  column: number;
}

export interface TextMove {
  from: number;
  to: number;
  target: number;
}

export interface TableChange {
  changes: TextChange[];
  target: CellPosition;
  moves?: TextMove[];
}

export const HEADER_ROW = -1;

const PREFIX_PATTERN = /^[\s>]*/;
const DELIMITERS: Record<ColumnAlign, string> = {
  none: "---",
  left: ":--",
  center: ":-:",
  right: "--:",
};

function pipePositions(text: string) {
  const positions: number[] = [];
  for (let index = 0; index < text.length; index++) {
    if (text[index] === "\\") index += 1;
    else if (text[index] === "|") positions.push(index);
  }
  return positions;
}

function cellBetween(source: string, from: number, to: number, innerFrom: number, innerTo: number): TableCell {
  const inner = source.slice(innerFrom, innerTo);
  const text = inner.trim();
  const contentFrom = text
    ? innerFrom + inner.length - inner.trimStart().length
    : Math.min(innerFrom + 1, innerTo);
  return { from, to, innerFrom, innerTo, contentFrom, contentTo: contentFrom + text.length };
}

function parseRow(source: string, lineFrom: number, lineTo: number, isFirst: boolean): TableRow {
  const line = source.slice(lineFrom, lineTo);
  const prefix = isFirst ? "" : (PREFIX_PATTERN.exec(line)?.[0] ?? "");
  const from = lineFrom + prefix.length;
  const text = source.slice(from, lineTo);
  const pipes = pipePositions(text).map((position) => position + from);
  const contentEnd = from + text.trimEnd().length;
  const hasLeadingPipe = pipes[0] === from;
  const lastPipe = pipes[pipes.length - 1];
  const hasTrailingPipe = pipes.length > 1 && lastPipe === contentEnd - 1;
  const starts = hasLeadingPipe ? pipes : [from, ...pipes];
  const cellStarts = hasTrailingPipe ? starts.slice(0, -1) : starts;
  const cells = cellStarts.map((start, index) => {
    const isLast = index === cellStarts.length - 1;
    const next = cellStarts[index + 1];
    const innerFrom = source[start] === "|" && pipes.includes(start) ? start + 1 : start;
    const innerTo = isLast ? (hasTrailingPipe ? lastPipe : lineTo) : next;
    return cellBetween(source, start, isLast ? lineTo : next, innerFrom, innerTo);
  });
  return { from, to: lineTo, prefix, cells };
}

function alignOf(source: string, cell: TableCell): ColumnAlign {
  const text = source.slice(cell.contentFrom, cell.contentTo);
  const isLeft = text.startsWith(":");
  const isRight = text.endsWith(":");
  if (isLeft && isRight) return "center";
  if (isLeft) return "left";
  return isRight ? "right" : "none";
}

export function parseTable(source: string, from: number, to: number): MarkdownTable | null {
  const rows: TableRow[] = [];
  let lineFrom = from;
  for (const line of source.slice(from, to).split("\n")) {
    rows.push(parseRow(source, lineFrom, lineFrom + line.length, rows.length === 0));
    lineFrom += line.length + 1;
  }
  const [header, delimiter, ...body] = rows;
  if (!header || !delimiter) return null;
  const linePrefix = body[0]?.prefix ?? delimiter.prefix;
  return {
    from,
    to,
    header: { ...header, prefix: linePrefix },
    delimiter,
    body,
    aligns: delimiter.cells.map((cell) => alignOf(source, cell)),
  };
}

export function rowAt(table: MarkdownTable, row: number) {
  return row === HEADER_ROW ? table.header : table.body[row];
}

export function cellAt(table: MarkdownTable, { row, column }: CellPosition): TableCell | null {
  const cells = rowAt(table, row)?.cells;
  return cells?.[Math.min(column, cells.length - 1)] ?? null;
}

export function positionInTable(table: MarkdownTable, offset: number): CellPosition | null {
  if (offset < table.from || offset > table.to) return null;
  const rows = [table.header, ...table.body];
  const index = rows.findIndex((row) => offset >= row.from - row.prefix.length && offset <= row.to);
  if (index < 0) return { row: HEADER_ROW, column: table.header.cells.length - 1 };
  const { cells } = rows[index];
  const column = cells.findIndex((cell) => offset < cell.to);
  return { row: index - 1, column: column < 0 ? cells.length - 1 : column };
}

export function nextCell(table: MarkdownTable, { row, column }: CellPosition, step: 1 | -1): CellPosition | null {
  const width = table.header.cells.length;
  const index = (row + 1) * width + column + step;
  const count = (table.body.length + 1) * width;
  if (index < 0 || index >= count) return null;
  return { row: Math.floor(index / width) - 1, column: index % width };
}

function allRows(table: MarkdownTable) {
  return [table.header, table.delimiter, ...table.body];
}

function emptyRow(columnCount: number) {
  return `|${"  |".repeat(columnCount)}`;
}

export function insertRow(table: MarkdownTable, after: number): TableChange {
  const above = after === HEADER_ROW ? table.delimiter : table.body[after];
  const row = `\n${table.delimiter.prefix}${emptyRow(table.header.cells.length)}`;
  return {
    changes: [{ from: above.to, to: above.to, insert: row }],
    target: { row: after + 1, column: 0 },
  };
}

export function deleteRow(table: MarkdownTable, { row, column }: CellPosition): TableChange | null {
  const removed = table.body[row];
  if (!removed) return null;
  const isLast = row === table.body.length - 1;
  return {
    changes: [{ from: removed.from - removed.prefix.length - 1, to: removed.to, insert: "" }],
    target: { row: isLast ? row - 1 : row, column },
  };
}

interface TextSpan {
  from: number;
  to: number;
}

function swapSpans(source: string, one: TextSpan, other: TextSpan) {
  const [first, second] = one.from < other.from ? [one, other] : [other, one];
  const firstText = source.slice(first.from, first.to);
  const secondText = source.slice(second.from, second.to);
  return {
    changes: [
      { from: first.from, to: first.to, insert: secondText },
      { from: second.from, to: second.to, insert: firstText },
    ],
    moves: [
      { from: second.from, to: second.to, target: first.from },
      { from: first.from, to: first.to, target: second.from + secondText.length - firstText.length },
    ],
  };
}

export function moveRow(source: string, table: MarkdownTable, { row, column }: CellPosition, step: 1 | -1): TableChange | null {
  const moved = table.body[row];
  const other = table.body[row + step];
  if (!moved || !other) return null;
  return { ...swapSpans(source, moved, other), target: { row: row + step, column } };
}

function hasLeadingPipe(row: TableRow) {
  return row.cells[0].innerFrom > row.cells[0].from;
}

function columnInsertion(row: TableRow, column: number, filler: string): TextChange {
  const next = row.cells[column];
  if (next) {
    const isPiped = next.innerFrom > next.from;
    return { from: next.from, to: next.from, insert: isPiped ? `|${filler}` : `|${filler}| ` };
  }
  const last = row.cells[row.cells.length - 1];
  const hasTrailingPipe = last.innerTo < last.to;
  return {
    from: last.innerTo,
    to: last.innerTo,
    insert: hasTrailingPipe ? `|${filler}` : ` |${filler}|`,
  };
}

export function insertColumn(table: MarkdownTable, row: number, column: number): TableChange {
  return {
    changes: allRows(table).map((line) =>
      columnInsertion(line, column, line === table.delimiter ? ` ${DELIMITERS.none} ` : "  ")
    ),
    target: { row, column },
  };
}

export function deleteColumn(table: MarkdownTable, { row, column }: CellPosition): TableChange | null {
  const width = table.header.cells.length;
  if (width < 2) return null;
  const changes = allRows(table).flatMap((line) => {
    const cell = line.cells[column];
    if (!cell) return [];
    const isPiped = cell.innerFrom > cell.from;
    const to = isPiped ? cell.innerTo : (line.cells[column + 1]?.innerFrom ?? cell.innerTo);
    const needsPipe = width === 2 && !hasLeadingPipe(line);
    const isFirst = column === 0;
    const removal = { from: cell.from, to, insert: needsPipe && isFirst ? "|" : "" };
    if (!needsPipe || isFirst) return [removal];
    return [{ from: line.from, to: line.from, insert: "| " }, removal];
  });
  return { changes, target: { row, column: Math.min(column, width - 2) } };
}

export function moveColumn(source: string, table: MarkdownTable, { row, column }: CellPosition, step: 1 | -1): TableChange | null {
  const other = column + step;
  if (other < 0 || other >= table.header.cells.length) return null;
  const swaps = allRows(table).flatMap((line) => {
    const moved = line.cells[column];
    const swapped = line.cells[other];
    if (!moved || !swapped) return [];
    const innerOf = (cell: TableCell) => ({ from: cell.innerFrom, to: cell.innerTo });
    return [swapSpans(source, innerOf(moved), innerOf(swapped))];
  });
  return {
    changes: swaps.flatMap((swap) => swap.changes),
    moves: swaps.flatMap((swap) => swap.moves),
    target: { row, column: other },
  };
}

export function alignColumn(table: MarkdownTable, { row, column }: CellPosition, align: ColumnAlign): TableChange | null {
  const cell = table.delimiter.cells[column];
  if (!cell) return null;
  return {
    changes: [{ from: cell.contentFrom, to: cell.contentTo, insert: DELIMITERS[align] }],
    target: { row, column },
  };
}

export function cellText(text: string) {
  return text
    .replace(/\s*\n\s*/g, " ")
    .replace(/(?<!\\)\|/g, "\\|")
    .trim();
}

export function parseSpreadsheet(text: string): string[][] | null {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
  if (!lines.every((line) => line.includes("\t"))) return null;
  return lines.map((line) => line.split("\t").map(cellText));
}

export function tableFromRows(rows: string[][]) {
  const width = Math.max(...rows.map((row) => row.length));
  const lineOf = (row: string[]) =>
    `| ${Array.from({ length: width }, (_, column) => row[column] ?? "").join(" | ")} |`;
  const [header, ...body] = rows;
  const delimiter = lineOf(Array.from({ length: width }, () => DELIMITERS.none));
  return [lineOf(header), delimiter, ...body.map(lineOf)].join("\n");
}

function addMissingCells(line: TableRow, width: number, valueAt: (column: number) => string): TextChange[] {
  const count = width - line.cells.length;
  if (count <= 0) return [];
  const values = Array.from({ length: count }, (_, index) => valueAt(line.cells.length + index));
  return [columnInsertion(line, line.cells.length, ` ${values.join(" | ")} `)];
}

export function fillCells(table: MarkdownTable, start: CellPosition, rows: string[][]): TableChange {
  const pastedWidth = start.column + Math.max(...rows.map((values) => values.length));
  const currentWidth = table.header.cells.length;
  const width = Math.max(currentWidth, pastedWidth);
  const pastedAt = (row: number, column: number) =>
    rows[row - start.row]?.[column - start.column];

  const changes: TextChange[] = [];
  [table.header, ...table.body].forEach((line, index) => {
    const row = HEADER_ROW + index;
    line.cells.forEach((cell, column) => {
      const value = pastedAt(row, column);
      if (value !== undefined) changes.push({ from: cell.contentFrom, to: cell.contentTo, insert: value });
    });
    const isPasted = rows[row - start.row] !== undefined;
    if (isPasted || width > currentWidth) {
      changes.push(...addMissingCells(line, width, (column) => pastedAt(row, column) ?? ""));
    }
  });
  changes.push(...addMissingCells(table.delimiter, width, () => DELIMITERS.none));

  const newRows = rows.slice(table.body.length - start.row).map((_, index) => {
    const row = table.body.length + index;
    const cells = Array.from({ length: width }, (_, column) => pastedAt(row, column) ?? "");
    return `\n${table.delimiter.prefix}| ${cells.join(" | ")} |`;
  });
  if (newRows.length) changes.push({ from: table.to, to: table.to, insert: newRows.join("") });
  return {
    changes,
    target: {
      row: start.row + rows.length - 1,
      column: start.column + rows[rows.length - 1].length - 1,
    },
  };
}
