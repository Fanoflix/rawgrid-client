import type { Range } from "@codemirror/state";
import type { DecorationSet, ViewUpdate } from "@codemirror/view";
import { Decoration, EditorView, ViewPlugin } from "@codemirror/view";

import { structureField } from "@/tools/md-builder/editor/structure";

const TAB_WIDTH = 4;
const CARET_MARGIN_PX = 24;

function columnsOf(text: string) {
  return [...text].reduce((columns, character) => columns + (character === "\t" ? TAB_WIDTH : 1), 0);
}

function widestColumns(view: EditorView): DecorationSet {
  const { lines } = view.state.field(structureField);
  const ranges: Range<Decoration>[] = [];
  let block: { from: number; columns: number }[] = [];
  const finishBlock = () => {
    const widest = Math.max(0, ...block.map((line) => line.columns));
    block.forEach((line) =>
      ranges.push(Decoration.line({ attributes: { style: `--md-code-columns:${widest}` } }).range(line.from))
    );
    block = [];
  };
  for (const line of lines) {
    if (!line.classes.includes("md-code")) continue;
    if (line.classes.includes("md-code-first") && block.length) finishBlock();
    block.push({
      from: line.from,
      columns: columnsOf(view.state.sliceDoc(line.contentStart, line.to)),
    });
  }
  finishBlock();
  return Decoration.set(ranges, true);
}

function blockOf(line: Element) {
  const lines: Element[] = [line];
  const isStart = (element: Element) => element.classList.contains("md-code-first");
  for (let above = line; !isStart(above); ) {
    const previous = above.previousElementSibling;
    if (!previous?.classList.contains("md-code")) break;
    lines.push(previous);
    above = previous;
  }
  for (let below = line.nextElementSibling; below?.classList.contains("md-code"); ) {
    if (isStart(below)) break;
    lines.push(below);
    below = below.nextElementSibling;
  }
  return lines;
}

function alignBlock(line: Element, scrollLeft: number) {
  for (const sibling of blockOf(line)) {
    if (sibling.scrollLeft !== scrollLeft) sibling.scrollLeft = scrollLeft;
  }
}

function keepCaretVisible(view: EditorView) {
  view.requestMeasure({
    key: "md-code-caret",
    read() {
      const { head } = view.state.selection.main;
      const { node } = view.domAtPos(head);
      const start = node instanceof Element ? node : node.parentElement;
      const line = start?.closest(".cm-line.md-code");
      const caret = line && view.coordsAtPos(head);
      if (!line || !caret) return null;
      const { left, right } = line.getBoundingClientRect();
      const overRight = caret.right + CARET_MARGIN_PX - right;
      const overLeft = left + CARET_MARGIN_PX - caret.left;
      const canScrollBack = line.scrollLeft > 0;
      if (overRight > 0) return { line, scrollLeft: line.scrollLeft + overRight };
      if (overLeft > 0 && canScrollBack) {
        return { line, scrollLeft: Math.max(0, line.scrollLeft - overLeft) };
      }
      return { line, scrollLeft: line.scrollLeft };
    },
    write(target) {
      if (target) alignBlock(target.line, target.scrollLeft);
    },
  });
}

export const codeScroll = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = widestColumns(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged) this.decorations = widestColumns(update.view);
      if (update.docChanged || update.selectionSet) keepCaretVisible(update.view);
    }
  },
  {
    decorations: (plugin) => plugin.decorations,
    eventObservers: {
      scroll(event) {
        const line = event.target;
        if (line instanceof Element && line.matches(".cm-line.md-code")) {
          alignBlock(line, line.scrollLeft);
        }
      },
    },
  }
);
