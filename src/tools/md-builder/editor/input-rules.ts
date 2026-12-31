import type { EditorState, TransactionSpec } from "@codemirror/state";
import {
  EditorSelection,
  EditorState as State,
  StateEffect,
} from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import { tableSpotAt, structureLineAt } from "@/tools/md-builder/editor/navigation";
import { externalSync, structuralEdit } from "@/tools/md-builder/editor/steps";
import { tableTransaction } from "@/tools/md-builder/editor/table-commands";
import {
  containsCriticMarkup,
  parseCriticMarkup,
} from "@/tools/md-builder/lib/critic-markup";
import {
  cellText,
  fillCells,
  parseSpreadsheet,
  tableFromRows,
} from "@/tools/md-builder/lib/table-edit";

export const refusedMarkup = StateEffect.define<null>();

const WRAPPING_KEYS: Record<string, string> = {
  "*": "*",
  _: "_",
  "`": "`",
  "~": "~",
  "(": ")",
  "[": "]",
  '"': '"',
};
const FENCE = "```";
const URL_PATTERN = /^https?:\/\/\S+$/;
const HTML_TABLE_PATTERN = /<table[\s>]/i;

function wrapSelection(view: EditorView, open: string) {
  const { main } = view.state.selection;
  const selected = view.state.sliceDoc(main.from, main.to);
  const isWrappable =
    !main.empty && selected.trim() !== "" && !selected.includes("\n") && open in WRAPPING_KEYS;
  if (!isWrappable) return false;
  view.dispatch({
    changes: [
      { from: main.from, insert: open },
      { from: main.to, insert: WRAPPING_KEYS[open] },
    ],
    selection: EditorSelection.range(main.anchor + 1, main.head + 1),
    userEvent: "input.type",
  });
  return true;
}

function closeFence(view: EditorView, from: number, to: number, text: string) {
  const { state } = view;
  const line = structureLineAt(state, from);
  if (text !== "`" || from !== to || to !== line.to || line.kind === "code") return false;
  if (`${state.sliceDoc(line.contentStart, from)}${text}` !== FENCE) return false;
  const prefix = state.sliceDoc(line.from, line.contentStart).replace(/[^>\s]/g, " ");
  view.dispatch({
    changes: { from, insert: `${text}\n${prefix}\n${prefix}${FENCE}` },
    selection: EditorSelection.cursor(from + 1),
    userEvent: "input.type",
  });
  return true;
}

const typingRules = EditorView.inputHandler.of((view, from, to, text) => {
  if (view.composing || view.compositionStarted) return false;
  return wrapSelection(view, text) || closeFence(view, from, to, text);
});

function pasteLink(view: EditorView, text: string) {
  const { main } = view.state.selection;
  const selected = view.state.sliceDoc(main.from, main.to);
  const url = text.trim();
  const isLinkable =
    !main.empty && URL_PATTERN.test(url) && !URL_PATTERN.test(selected.trim()) && !selected.includes("\n");
  if (!isLinkable) return false;
  const insert = `[${selected}](${url})`;
  view.dispatch({
    changes: { from: main.from, to: main.to, insert },
    selection: EditorSelection.cursor(main.from + insert.length),
    userEvent: "input.paste",
    scrollIntoView: true,
  });
  return true;
}

function spreadsheetRows(data: DataTransfer, text: string) {
  const isFromTable = HTML_TABLE_PATTERN.test(data.getData("text/html"));
  const rows = parseSpreadsheet(text);
  if (rows) {
    const hasEqualRows = rows.every((row) => row.length === rows[0].length);
    const isIndented = /^\s/m.test(text);
    const isPlainGrid = rows.length > 1 && hasEqualRows && !isIndented;
    return isFromTable || isPlainGrid ? rows : null;
  }
  const lines = text.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
  return isFromTable && lines.length > 1 ? lines.map((line) => [cellText(line)]) : null;
}

function insertTable(state: EditorState, rows: string[][]): TransactionSpec {
  const { main } = state.selection;
  const line = structureLineAt(state, main.from);
  const before = state.sliceDoc(line.contentStart, main.from).trim() ? "\n\n" : "";
  const after = state.sliceDoc(main.to, state.doc.lineAt(main.to).to).trim() ? "\n\n" : "";
  const table = tableFromRows(rows);
  return {
    changes: { from: main.from, to: main.to, insert: `${before}${table}${after}` },
    selection: EditorSelection.cursor(main.from + before.length + table.length - 2),
    annotations: structuralEdit.of(true),
    userEvent: "input.paste",
    scrollIntoView: true,
  };
}

function pasteSpreadsheet(view: EditorView, data: DataTransfer, text: string) {
  const { state } = view;
  const { main } = state.selection;
  const line = structureLineAt(state, main.from);
  if (line.kind === "code" || line.kind === "raw" || line.kind === "fence-open") return false;
  const rows = spreadsheetRows(data, text);
  if (!rows) return false;
  const spot = tableSpotAt(state, main.from);
  if (spot) {
    const change = fillCells(spot.table, spot.position, rows);
    view.dispatch(tableTransaction(state, spot.table, change, "input.paste"));
    return true;
  }
  if (rows[0].length < 2 || line.listDepth > 0 || line.quoteDepth > 0) return false;
  view.dispatch(insertTable(state, rows));
  return true;
}

const pasteRules = EditorView.domEventHandlers({
  paste(event, view) {
    const data = event.clipboardData;
    const text = data?.getData("text/plain");
    if (!data || !text) return false;
    const isHandled = pasteLink(view, text) || pasteSpreadsheet(view, data, text);
    if (isHandled) event.preventDefault();
    return isHandled;
  },
});

const stripPastedComments = EditorView.clipboardInputFilter.of((text) =>
  containsCriticMarkup(text) ? parseCriticMarkup(text).source : text
);

function countMarkup(text: string) {
  return text.match(/==\}|\{==|<<\}|\{>>/g)?.length ?? 0;
}

const refuseTypedMarkup = State.transactionFilter.of((transaction) => {
  const isOwn =
    transaction.annotation(externalSync) === true ||
    transaction.isUserEvent("undo") ||
    transaction.isUserEvent("redo");
  if (!transaction.docChanged || isOwn) return transaction;
  const { startState } = transaction;
  let added = 0;
  transaction.changes.iterChangedRanges((fromA, toA, fromB, toB) => {
    const before = startState.sliceDoc(Math.max(0, fromA - 2), toA + 2);
    const after = transaction.newDoc.sliceString(Math.max(0, fromB - 2), toB + 2);
    added += countMarkup(after) - countMarkup(before);
  });
  return added > 0 ? [{ effects: refusedMarkup.of(null) }] : transaction;
});

export const inputRules = [typingRules, pasteRules, stripPastedComments, refuseTypedMarkup];
