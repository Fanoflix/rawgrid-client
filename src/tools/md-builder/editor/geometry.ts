import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

import {
  clampToCell,
  structureLineAt,
  tableSpotAt,
} from "@/tools/md-builder/editor/navigation";
import type { TextRange } from "@/tools/md-builder/lib/text-edit";

export interface BoxWithin {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function boxWithin(container: HTMLElement, rect: DOMRect): BoxWithin {
  const containerRect = container.getBoundingClientRect();
  return {
    top: rect.top - containerRect.top + container.scrollTop,
    left: rect.left - containerRect.left + container.scrollLeft,
    width: rect.width,
    height: rect.height,
  };
}

export function topOf(view: EditorView, container: HTMLElement, position: number) {
  const at = Math.min(position, view.state.doc.length);
  const { from, to } = view.viewport;
  const coords = at >= from && at <= to ? view.coordsAtPos(at, 1) : null;
  const offset = container.scrollTop - container.getBoundingClientRect().top;
  if (coords) return coords.top + offset;
  const block = view.lineBlockAt(at);
  const share = block.length ? (at - block.from) / block.length : 0;
  return view.documentTop + block.top + block.height * share + offset;
}

function textStartOn(state: EditorState, position: number) {
  const line = structureLineAt(state, position);
  const marks = line.kind === "heading" ? /^#{1,6}[ \t]*/.exec(state.sliceDoc(line.contentStart, line.to)) : null;
  return line.contentStart + (marks?.[0].length ?? 0);
}

function skipBlanksForward(state: EditorState, from: number, to: number) {
  const text = state.sliceDoc(from, to);
  return from + text.length - text.trimStart().length;
}

function skipBlanksBackward(state: EditorState, from: number, to: number) {
  return from + state.sliceDoc(from, to).trimEnd().length;
}

export function selectedText(state: EditorState): TextRange | null {
  const { main } = state.selection;
  if (main.empty) return null;
  let start = skipBlanksForward(state, main.from, main.to);
  start = Math.max(start, textStartOn(state, start));
  const startSpot = tableSpotAt(state, start);
  if (startSpot) start = Math.max(start, startSpot.cell.contentFrom);

  let end = skipBlanksBackward(state, start, Math.max(start, main.to));
  while (end > start && end <= textStartOn(state, end)) {
    end = skipBlanksBackward(state, start, Math.max(start, state.doc.lineAt(end).from));
  }
  const endSpot = tableSpotAt(state, end);
  if (endSpot) end = clampToCell(endSpot.cell, end);
  return end > start ? { start, end } : null;
}
