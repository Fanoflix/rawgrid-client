import { describe, expect, it } from "vitest";

import {
  alignColumn,
  cellAt,
  deleteColumn,
  deleteRow,
  fillCells,
  HEADER_ROW,
  insertColumn,
  insertRow,
  moveColumn,
  moveRow,
  nextCell,
  parseSpreadsheet,
  parseTable,
  positionInTable,
  tableFromRows,
  type MarkdownTable,
  type TableChange,
  type TextChange,
} from "@/tools/md-builder/lib/table-edit";

const PIPED = "| Try | Wait |\n| --- | ---: |\n| 1 | 1 s |\n| 2 |  |";
const BARE = "Try | Wait\n--- | ---\n1 | 1 s";
const QUOTED = "> intro\n>\n> | a | b |\n> | - | - |\n> | 1 | 2 |";

function tableIn(source: string, from = 0): MarkdownTable {
  const table = parseTable(source, from, source.length);
  if (!table) throw new Error("no table");
  return table;
}

function applied(source: string, changes: TextChange[]) {
  return [...changes]
    .sort((first, second) => second.from - first.from)
    .reduce((text, change) => text.slice(0, change.from) + change.insert + text.slice(change.to), source);
}

function result(source: string, change: TableChange | null) {
  if (!change) throw new Error("no change");
  return applied(source, change.changes);
}

function texts(source: string, table: MarkdownTable) {
  return [table.header, ...table.body].map((row) =>
    row.cells.map((cell) => source.slice(cell.contentFrom, cell.contentTo))
  );
}

describe("parseTable", () => {
  it("reads cells with and without outer pipes", () => {
    expect(texts(PIPED, tableIn(PIPED))).toEqual([["Try", "Wait"], ["1", "1 s"], ["2", ""]]);
    expect(texts(BARE, tableIn(BARE))).toEqual([["Try", "Wait"], ["1", "1 s"]]);
    expect(tableIn(PIPED).aligns).toEqual(["none", "right"]);
  });

  it("keeps an escaped pipe inside its cell", () => {
    const source = "| a \\| b | c |\n| - | - |";
    expect(texts(source, tableIn(source))).toEqual([["a \\| b", "c"]]);
  });

  it("reads a table inside a quote", () => {
    const table = tableIn(QUOTED, QUOTED.indexOf("| a"));
    expect(texts(QUOTED, table)).toEqual([["a", "b"], ["1", "2"]]);
    expect(result(QUOTED, insertRow(table, 0))).toBe(`${QUOTED}\n> |  |  |`);
  });

  it("covers every character of a row with its cells", () => {
    for (const source of [PIPED, BARE]) {
      const table = tableIn(source);
      for (const row of [table.header, ...table.body]) {
        expect(row.cells[0].from).toBe(row.from);
        expect(row.cells.at(-1)?.to).toBe(row.to);
        row.cells.slice(1).forEach((cell, index) => expect(cell.from).toBe(row.cells[index].to));
      }
    }
  });
});

describe("moving between cells", () => {
  it("finds the cell at an offset and walks to the next one", () => {
    const table = tableIn(PIPED);
    expect(positionInTable(table, PIPED.indexOf("Wait"))).toEqual({ row: HEADER_ROW, column: 1 });
    expect(positionInTable(table, PIPED.indexOf("1 s"))).toEqual({ row: 0, column: 1 });
    expect(nextCell(table, { row: HEADER_ROW, column: 1 }, 1)).toEqual({ row: 0, column: 0 });
    expect(nextCell(table, { row: HEADER_ROW, column: 0 }, -1)).toBeNull();
    expect(nextCell(table, { row: 1, column: 1 }, 1)).toBeNull();
    expect(cellAt(table, { row: 1, column: 1 })?.contentFrom).toBe(PIPED.length - 2);
  });
});

describe("rows", () => {
  it("adds, deletes and moves rows without touching the others", () => {
    const table = tableIn(PIPED);
    expect(result(PIPED, insertRow(table, HEADER_ROW))).toBe(
      "| Try | Wait |\n| --- | ---: |\n|  |  |\n| 1 | 1 s |\n| 2 |  |"
    );
    expect(result(PIPED, deleteRow(table, { row: 0, column: 1 }))).toBe(
      "| Try | Wait |\n| --- | ---: |\n| 2 |  |"
    );
    expect(result(PIPED, moveRow(PIPED, table, { row: 0, column: 0 }, 1))).toBe(
      "| Try | Wait |\n| --- | ---: |\n| 2 |  |\n| 1 | 1 s |"
    );
    expect(moveRow(PIPED, table, { row: 0, column: 0 }, -1)).toBeNull();
    expect(deleteRow(table, { row: HEADER_ROW, column: 0 })).toBeNull();
  });
});

describe("columns", () => {
  it("adds a column at the start, middle and end", () => {
    const table = tableIn(PIPED);
    expect(result(PIPED, insertColumn(table, 0, 1)).split("\n").slice(0, 3)).toEqual([
      "| Try |  | Wait |",
      "| --- | --- | ---: |",
      "| 1 |  | 1 s |",
    ]);
    expect(result(PIPED, insertColumn(table, 0, 2)).split("\n")[2]).toBe("| 1 | 1 s |  |");
    expect(result(PIPED, insertColumn(table, 0, 0)).split("\n")[2]).toBe("|  | 1 | 1 s |");
  });

  it("deletes, moves and aligns a column", () => {
    const table = tableIn(PIPED);
    expect(result(PIPED, deleteColumn(table, { row: 0, column: 1 })).split("\n").slice(0, 3)).toEqual([
      "| Try |",
      "| --- |",
      "| 1 |",
    ]);
    expect(result(PIPED, moveColumn(PIPED, table, { row: 0, column: 0 }, 1)).split("\n").slice(0, 3)).toEqual([
      "| Wait | Try |",
      "| ---: | --- |",
      "| 1 s | 1 |",
    ]);
    expect(result(PIPED, alignColumn(table, { row: 0, column: 0 }, "center")).split("\n")[1]).toBe(
      "| :-: | ---: |"
    );
  });

  it("keeps a table without outer pipes valid", () => {
    const table = tableIn(BARE);
    for (const change of [
      insertColumn(table, 0, 0),
      insertColumn(table, 0, 1),
      insertColumn(table, 0, 2),
    ]) {
      const next = result(BARE, change);
      expect(tableIn(next).body[0].cells).toHaveLength(3);
      expect(tableIn(next).delimiter.cells).toHaveLength(3);
    }
    expect(result(BARE, deleteColumn(table, { row: 0, column: 0 }))).toBe("| Wait\n| ---\n| 1 s");
    expect(result(BARE, deleteColumn(table, { row: 0, column: 1 }))).toBe("| Try \n| --- \n| 1 ");
  });
});

describe("pasting", () => {
  it("turns spreadsheet cells into a table", () => {
    const rows = parseSpreadsheet("Name\tNote\r\nAnn\ta|b\r\n");
    expect(rows).toEqual([["Name", "Note"], ["Ann", "a\\|b"]]);
    expect(tableFromRows(rows!)).toBe("| Name | Note |\n| --- | --- |\n| Ann | a\\|b |");
    expect(parseSpreadsheet("just\ntext")).toBeNull();
  });

  it("fills cells from the current one and adds rows when it runs out", () => {
    const table = tableIn(PIPED);
    expect(result(PIPED, fillCells(table, { row: 1, column: 0 }, [["x", "y"], ["z", "w"]]))).toBe(
      "| Try | Wait |\n| --- | ---: |\n| 1 | 1 s |\n| x | y |\n| z | w |"
    );
  });

  it("adds columns when the pasted cells are wider than the table", () => {
    expect(result(PIPED, fillCells(tableIn(PIPED), { row: 0, column: 1 }, [["x", "y", "z"], ["w"]]))).toBe(
      "| Try | Wait |  |  |\n| --- | ---: | --- | --- |\n| 1 | x | y | z |\n| 2 | w |  |  |"
    );
    expect(result(BARE, fillCells(tableIn(BARE), { row: HEADER_ROW, column: 1 }, [["B", "C"], ["2", "3"]]))).toBe(
      "Try | B | C |\n--- | --- | --- |\n1 | 2 | 3 |"
    );
  });

  it("fills cells that a short row leaves out", () => {
    const short = "| a | b |\n| - | - |\n| 1 |";
    expect(result(short, fillCells(tableIn(short), { row: 0, column: 0 }, [["x", "y"]]))).toBe(
      "| a | b |\n| - | - |\n| x | y |"
    );
  });
});
