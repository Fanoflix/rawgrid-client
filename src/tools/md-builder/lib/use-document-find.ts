import type { RefObject } from "react";
import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { EditorSelection } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

import type { FindMatch } from "@/tools/md-builder/lib/find-text";
import {
  findMatches,
  matchFrom,
  stepMatch,
} from "@/tools/md-builder/lib/find-text";

export interface FindPosition {
  match: FindMatch;
  tick: number;
}

const NO_MATCHES: FindMatch[] = [];

export function useDocumentFind(editorRef: RefObject<EditorView | null>, source: string) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [currentStart, setCurrentStart] = useState(0);
  const [openTick, setOpenTick] = useState(0);
  const [jump, setJump] = useState<FindPosition | null>(null);
  const searchedSource = useDeferredValue(source);
  const matches = useMemo(
    () => (isOpen ? findMatches(searchedSource, query) : NO_MATCHES),
    [isOpen, query, searchedSource]
  );
  const current = matchFrom(matches, currentStart);

  const goTo = useCallback((match: FindMatch | undefined) => {
    if (!match) return;
    setCurrentStart(match.start);
    setJump((previous) => ({ match, tick: (previous?.tick ?? 0) + 1 }));
  }, []);

  function search(text: string, from = currentStart) {
    setQuery(text);
    const found = findMatches(source, text);
    goTo(found[matchFrom(found, from)]);
  }

  function open() {
    const editor = editorRef.current;
    if (!editor) return;
    const { main } = editor.state.selection;
    const selected = editor.state.sliceDoc(main.from, main.to);
    const isSearchable = selected.trim() !== "" && !selected.includes("\n");
    setIsOpen(true);
    setOpenTick((tick) => tick + 1);
    search(isSearchable ? selected : query, main.from);
  }

  function step(direction: 1 | -1) {
    if (!isOpen) {
      open();
      return;
    }
    goTo(matches[stepMatch(current, matches.length, direction)]);
  }

  function close() {
    if (!isOpen) return;
    setIsOpen(false);
    const editor = editorRef.current;
    const match = matches[current];
    if (!editor) return;
    editor.focus();
    if (match && match.end <= editor.state.doc.length) {
      editor.dispatch({ selection: EditorSelection.cursor(match.start), userEvent: "select" });
    }
  }

  return {
    isOpen,
    query,
    matches,
    current,
    jump,
    openTick,
    search,
    open,
    next: () => step(1),
    previous: () => step(-1),
    close,
  };
}

export type DocumentFind = ReturnType<typeof useDocumentFind>;
