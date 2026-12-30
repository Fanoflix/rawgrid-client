import {
  codeFolding,
  ensureSyntaxTree,
  foldCode,
  foldEffect,
  foldGutter,
  foldedRanges,
  syntaxTree,
  unfoldAll,
  unfoldCode,
} from "@codemirror/language";
import type { EditorState, Extension } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";

import { JSON_EDITOR_COPY } from "@/copy/json-editor";
import {
  containerAt,
  foldedPaths,
  multilineContainers,
  summarizeContainer,
  summaryLabel,
  type JsonContainer,
  type JsonFoldRange,
} from "@/lib/json-fold";

const FULL_PARSE_TIMEOUT_MS = 1000;

const CHEVRON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

function containersOf(state: EditorState) {
  const tree = ensureSyntaxTree(state, state.doc.length, FULL_PARSE_TIMEOUT_MS) ?? syntaxTree(state);
  return multilineContainers(tree, {
    readText: (from, to) => state.sliceDoc(from, to),
    lineAt: (position) => state.doc.lineAt(position).number,
  });
}

function foldContainers(view: EditorView, containers: readonly JsonContainer[]) {
  if (!containers.length) return false;
  view.dispatch({ effects: containers.map(({ from, to }) => foldEffect.of({ from, to })) });
  return true;
}

export function foldEveryLevel(view: EditorView) {
  return foldContainers(
    view,
    containersOf(view.state).filter((container) => container.depth > 0)
  );
}

export function foldedJsonPaths(state: EditorState) {
  const folds: JsonFoldRange[] = [];
  foldedRanges(state).between(0, state.doc.length, (from, to) => {
    folds.push({ from, to });
  });
  if (!folds.length) return new Set<string>();
  return foldedPaths(containersOf(state), folds);
}

export function refoldJsonPaths(view: EditorView, paths: ReadonlySet<string>) {
  if (!paths.size) return;
  foldContainers(
    view,
    containersOf(view.state).filter((container) => paths.has(container.path))
  );
}

function placeholderLabel(state: EditorState, range: JsonFoldRange) {
  const container = containerAt(syntaxTree(state), range.from);
  return container ? summaryLabel(summarizeContainer(container)) : JSON_EDITOR_COPY.folded;
}

function placeholderElement(_view: EditorView, onclick: (event: Event) => void, label: string) {
  const element = document.createElement("span");
  element.className = "cm-foldPlaceholder";
  element.textContent = label;
  element.setAttribute("aria-label", JSON_EDITOR_COPY.unfoldSummary(label));
  element.onclick = onclick;
  return element;
}

function markerElement(isOpen: boolean) {
  const element = document.createElement("span");
  element.className = isOpen ? "cm-json-fold-marker" : "cm-json-fold-marker cm-json-fold-marker-closed";
  element.setAttribute("aria-label", isOpen ? JSON_EDITOR_COPY.fold : JSON_EDITOR_COPY.unfold);
  element.innerHTML = CHEVRON_SVG;
  return element;
}

const foldTheme = EditorView.theme({
  ".cm-gutters": {
    backgroundColor: "transparent",
    border: "none",
    color: "var(--muted-foreground)",
  },
  ".cm-foldGutter .cm-gutterElement": {
    cursor: "pointer",
    paddingLeft: "4px",
  },
  ".cm-json-fold-marker": {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "1em",
    height: "1.2em",
    opacity: "0",
    transition: "opacity 120ms ease-out, color 120ms ease-out",
  },
  ".cm-json-fold-marker svg": {
    width: "0.85em",
    height: "0.85em",
  },
  "&:hover .cm-json-fold-marker": { opacity: "0.7" },
  ".cm-json-fold-marker-closed, &:hover .cm-json-fold-marker-closed": { opacity: "1" },
  ".cm-json-fold-marker-closed svg": { transform: "rotate(-90deg)" },
  ".cm-gutterElement:hover .cm-json-fold-marker": {
    opacity: "1",
    color: "var(--foreground)",
  },
  ".cm-foldPlaceholder": {
    backgroundColor: "color-mix(in oklab, var(--muted-foreground) 18%, transparent)",
    border: "none",
    borderRadius: "0",
    color: "var(--muted-foreground)",
    fontFamily: "var(--font-code)",
    margin: "0 2px",
    padding: "0 4px",
    cursor: "pointer",
  },
  ".cm-foldPlaceholder:hover": {
    backgroundColor: "color-mix(in oklab, var(--muted-foreground) 30%, transparent)",
    color: "var(--foreground)",
  },
});

export const jsonFolding: Extension = [
  codeFolding({ preparePlaceholder: placeholderLabel, placeholderDOM: placeholderElement }),
  foldGutter({ markerDOM: markerElement }),
  keymap.of([
    { key: "Ctrl-Shift-[", mac: "Cmd-Alt-[", run: foldCode },
    { key: "Ctrl-Shift-]", mac: "Cmd-Alt-]", run: unfoldCode },
    { key: "Ctrl-Alt-[", run: foldEveryLevel },
    { key: "Ctrl-Alt-]", run: unfoldAll },
  ]),
  foldTheme,
];
