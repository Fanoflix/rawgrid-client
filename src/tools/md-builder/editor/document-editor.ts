import {
  defaultKeymap,
  history,
  historyKeymap,
  redoDepth,
  undoDepth,
} from "@codemirror/commands";
import { presentableDiff } from "@codemirror/merge";
import type { EditorState, Extension, Transaction } from "@codemirror/state";
import {
  EditorSelection,
  Prec,
  Transaction as TransactionClass,
} from "@codemirror/state";
import type { KeyBinding, ViewUpdate } from "@codemirror/view";
import { EditorView, keymap, placeholder } from "@codemirror/view";

import { MD_BUILDER_COPY } from "@/copy/md-builder";
import {
  annotations,
  placeComments,
  type CommentMark,
} from "@/tools/md-builder/editor/annotations";
import {
  deleteBackward,
  deleteForward,
  indent,
  insertLineBreak,
  outdent,
  splitBlock,
  toggleFormat,
} from "@/tools/md-builder/editor/commands";
import { codeScroll } from "@/tools/md-builder/editor/code-scroll";
import {
  inputRules,
  refusedMarkup,
} from "@/tools/md-builder/editor/input-rules";
import { parsedField } from "@/tools/md-builder/editor/markdown-state";
import {
  cellFromElement,
  keepCursorReachable,
  moveCursorHorizontally,
  moveCursorVertically,
  moveToEdge,
  positionInCell,
} from "@/tools/md-builder/editor/navigation";
import { linkAt, livePreview } from "@/tools/md-builder/editor/preview";
import { externalSync } from "@/tools/md-builder/editor/steps";
import { structureField } from "@/tools/md-builder/editor/structure";
import {
  breakLineInCell,
  deleteBackwardInCell,
  deleteForwardInCell,
  goToCellBelow,
  goToNextCell,
  guardTables,
  selectCell,
} from "@/tools/md-builder/editor/table-commands";
import type { TextEdit } from "@/tools/md-builder/lib/text-edit";

export interface EditorEvents {
  onEdits: (edits: TextEdit[]) => void;
  onUpdate: (update: ViewUpdate) => void;
  onMarkupRefused: () => void;
  onCommentClick: (id: number) => void;
  onEscape: () => boolean;
}

const SYNC_DIFF_CONFIG = { scanLimit: 500, timeout: 200 };

const documentKeys: KeyBinding[] = [
  { key: "Enter", run: goToCellBelow },
  { key: "Enter", run: splitBlock },
  { key: "Shift-Enter", run: breakLineInCell },
  { key: "Shift-Enter", run: insertLineBreak },
  { key: "Backspace", run: deleteBackwardInCell },
  { key: "Backspace", run: deleteBackward },
  { key: "Ctrl-Backspace", mac: "Alt-Backspace", run: deleteBackwardInCell },
  { key: "Ctrl-Backspace", mac: "Alt-Backspace", run: deleteBackward },
  { mac: "Cmd-Backspace", run: deleteBackwardInCell },
  { mac: "Cmd-Backspace", run: deleteBackward },
  { key: "Delete", run: deleteForwardInCell },
  { key: "Delete", run: deleteForward },
  { key: "Tab", run: goToNextCell(1), shift: goToNextCell(-1) },
  { key: "Tab", run: indent, shift: outdent },
  { key: "ArrowUp", run: moveCursorVertically(false) },
  { key: "ArrowDown", run: moveCursorVertically(true) },
  { key: "ArrowLeft", run: moveCursorHorizontally(false) },
  { key: "ArrowRight", run: moveCursorHorizontally(true) },
  { key: "Home", mac: "Cmd-ArrowLeft", run: moveToEdge(false), shift: moveToEdge(false, true) },
  { key: "End", mac: "Cmd-ArrowRight", run: moveToEdge(true), shift: moveToEdge(true, true) },
  { mac: "Home", run: moveToEdge(false), shift: moveToEdge(false, true) },
  { mac: "End", run: moveToEdge(true), shift: moveToEdge(true, true) },
  { mac: "Ctrl-a", run: moveToEdge(false), shift: moveToEdge(false, true) },
  { mac: "Ctrl-e", run: moveToEdge(true), shift: moveToEdge(true, true) },
  { key: "Mod-a", run: selectCell },
  { key: "Mod-b", run: toggleFormat("bold"), stopPropagation: true, preventDefault: true },
  { key: "Mod-i", run: toggleFormat("italic"), preventDefault: true },
  { key: "Mod-e", run: toggleFormat("code"), preventDefault: true },
  { key: "Mod-Shift-x", run: toggleFormat("strike"), preventDefault: true },
];

function escapeKey(events: EditorEvents): KeyBinding {
  return {
    key: "Escape",
    run: (view) => {
      if (!events.onEscape()) view.contentDOM.blur();
      return true;
    },
  };
}

const RESERVED_KEYS = new Set(["Mod-Enter", "Mod-Alt-\\", "Mod-/", "Alt-A", "Ctrl-m"]);
const baseKeys = defaultKeymap.filter((binding) => !binding.key || !RESERVED_KEYS.has(binding.key));

const tablePointer = EditorView.mouseSelectionStyle.of((view, event) => {
  const start = tableCellUnder(view, event);
  if (start === null || event.button !== 0) return null;
  const { element, position } = start;
  const spot = cellFromElement(view, element);
  let anchor = position;
  return {
    get(current, extend) {
      if (event.detail > 1 && spot) return cellWordSelection(view, anchor, event.detail, spot.cell);
      const under = tableCellUnder(view, current);
      const head = under?.position ?? view.posAtCoords({ x: current.clientX, y: current.clientY }, false);
      const from = extend ? view.state.selection.main.anchor : anchor;
      return EditorSelection.single(from, head);
    },
    update(update) {
      if (update.docChanged) anchor = update.changes.mapPos(anchor);
    },
  };
});

function cellWordSelection(
  view: EditorView,
  position: number,
  clicks: number,
  cell: { contentFrom: number; contentTo: number }
) {
  if (clicks > 2) return EditorSelection.single(cell.contentFrom, cell.contentTo);
  const word = view.state.wordAt(position);
  if (!word) return EditorSelection.single(position);
  return EditorSelection.single(
    Math.max(cell.contentFrom, word.from),
    Math.min(cell.contentTo, word.to)
  );
}

function tableCellUnder(view: EditorView, event: MouseEvent) {
  const under = document.elementFromPoint(event.clientX, event.clientY);
  const element = under?.closest<HTMLElement>("th[data-cell], td[data-cell]");
  if (!element || !view.contentDOM.contains(element)) return null;
  const position = positionInCell(view, element, event.clientX, event.clientY);
  return position === null ? null : { element, position };
}

function isOpeningLink(event: MouseEvent) {
  const isModified = event.metaKey || event.ctrlKey;
  return isModified && event.target instanceof Element && event.target.closest("a") !== null;
}

function clickHandlers(events: EditorEvents) {
  return EditorView.domEventHandlers({
    mousedown: (event) => isOpeningLink(event),
    mouseup(event, view) {
      if (event.button !== 0 || !(event.target instanceof Element)) return false;
      if (isOpeningLink(event)) {
        const position = view.posAtCoords({ x: event.clientX, y: event.clientY }, false);
        const url = linkAt(view.state, position);
        if (url) window.open(url, "_blank", "noopener,noreferrer");
        return true;
      }
      const mark = event.target.closest<HTMLElement>("[data-c]");
      const commentId = Number(mark?.dataset.c);
      if (commentId && view.state.selection.main.empty) events.onCommentClick(commentId);
      return false;
    },
    drop: (event) => Boolean(event.dataTransfer?.types.includes("Files")),
    dragover: (event) => Boolean(event.dataTransfer?.types.includes("Files")),
  });
}

function anchorsOf(transactions: readonly Transaction[], changeStart: number) {
  const placed = new Map<number, CommentMark>();
  for (const transaction of transactions) {
    for (const effect of transaction.effects) {
      if (effect.is(placeComments)) effect.value.forEach((mark) => placed.set(mark.id, mark));
    }
  }
  return [...placed.values()].map((mark) => ({
    id: mark.id,
    start: mark.start - changeStart,
    end: mark.end - changeStart,
  }));
}

export function editsFrom(transactions: readonly Transaction[]): TextEdit[] {
  return transactions.flatMap((transaction) => {
    if (!transaction.docChanged || transaction.annotation(externalSync)) return [];
    const edits: TextEdit[] = [];
    transaction.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
      edits.unshift({
        start: fromA,
        before: transaction.startState.sliceDoc(fromA, toA),
        after: inserted.toString(),
        anchors: [],
      });
    });
    const last = edits[edits.length - 1];
    if (last) last.anchors = anchorsOf([transaction], last.start);
    return edits;
  });
}

function reportChanges(events: EditorEvents) {
  return EditorView.updateListener.of((update) => {
    const edits = editsFrom(update.transactions);
    if (edits.length) events.onEdits(edits);
    const isRefused = update.transactions.some((transaction) =>
      transaction.effects.some((effect) => effect.is(refusedMarkup))
    );
    if (isRefused) events.onMarkupRefused();
    events.onUpdate(update);
  });
}

export const documentModel: Extension = [
  history(),
  parsedField,
  structureField,
  annotations,
  keepCursorReachable,
  guardTables,
];

export function documentExtensions(events: EditorEvents): Extension {
  return [
    Prec.high(keymap.of([...documentKeys, escapeKey(events)])),
    keymap.of([...historyKeymap, ...baseKeys]),
    annotations,
    livePreview,
    documentModel,
    inputRules,
    codeScroll,
    tablePointer,
    clickHandlers(events),
    reportChanges(events),
    placeholder(MD_BUILDER_COPY.editor.placeholder),
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({ "aria-label": MD_BUILDER_COPY.editor.label }),
  ];
}

export function syncText(view: EditorView, source: string) {
  const current = view.state.doc.toString();
  if (current === source) return;
  const changes = presentableDiff(current, source, SYNC_DIFF_CONFIG).map((change) => ({
    from: change.fromA,
    to: change.toA,
    insert: source.slice(change.fromB, change.toB),
  }));
  view.dispatch({
    changes,
    annotations: [externalSync.of(true), TransactionClass.addToHistory.of(false)],
  });
}

export function historyDepth(state: EditorState) {
  return { undo: undoDepth(state), redo: redoDepth(state) };
}
