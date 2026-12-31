import type { RefObject } from "react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import type { FindMarks } from "@/tools/md-builder/editor/annotations";
import {
  setCommentMarks,
  setDiffMarks,
  setFindMarks,
} from "@/tools/md-builder/editor/annotations";
import type { EditorEvents } from "@/tools/md-builder/editor/document-editor";
import {
  documentExtensions,
  historyDepth,
} from "@/tools/md-builder/editor/document-editor";
import type { BoxWithin } from "@/tools/md-builder/editor/geometry";
import { boxWithin, selectedText, topOf } from "@/tools/md-builder/editor/geometry";
import { cellElementAt, tableSpotAt } from "@/tools/md-builder/editor/navigation";
import type { ImageUrls } from "@/tools/md-builder/editor/preview";
import { setImages, setSpotlight } from "@/tools/md-builder/editor/preview";
import { MD_BUILDER_CONFIG } from "@/tools/md-builder/lib/constants";
import type { ReviewDocument } from "@/tools/md-builder/lib/live-sync";
import type { DiffMarks } from "@/tools/md-builder/lib/source-diff";
import type { ColumnAlign } from "@/tools/md-builder/lib/table-edit";
import type { TextEdit, TextRange } from "@/tools/md-builder/lib/text-edit";
import type { DocumentFind } from "@/tools/md-builder/lib/use-document-find";
import type {
  EditHistory,
  PendingSelection,
} from "@/tools/md-builder/lib/use-md-builder";
import { scrollToCenter } from "@/tools/md-builder/lib/utils";

export interface CellSpot {
  box: BoxWithin;
  row: number;
  column: number;
  rowCount: number;
  columnCount: number;
  align: ColumnAlign;
}

interface DocumentEditorOptions {
  editorRef: RefObject<EditorView | null>;
  documentRef: RefObject<HTMLDivElement | null>;
  viewRef: RefObject<ReviewDocument>;
  documentId: number;
  comments: ReviewDocument["comments"];
  pendingRange: TextRange | null;
  activeCommentId: number | null;
  hoveredCommentId: number | null;
  focusTick: number;
  diffMarks: DiffMarks;
  imageUrls: ImageUrls;
  find: DocumentFind;
  layoutKey: string;
  onType: (edits: TextEdit[]) => void;
  onSelect: (selection: PendingSelection | null) => void;
  onHistoryChange: (history: EditHistory) => void;
  onMarkupRefused: () => void;
  onCommentClick: (id: number) => void;
}

const FIND_MARGIN_PX = 64;

function selectionIn(view: EditorView, container: HTMLElement): PendingSelection | null {
  const range = view.hasFocus ? selectedText(view.state) : null;
  const selection = window.getSelection();
  if (!range || !selection?.rangeCount) return null;
  const rect = selection.getRangeAt(0).getBoundingClientRect();
  return { range, anchor: boxWithin(container, rect) };
}

function cellSpotIn(view: EditorView, container: HTMLElement): CellSpot | null {
  const { main } = view.state.selection;
  const spot = view.hasFocus ? tableSpotAt(view.state, main.head) : null;
  const element = spot && cellElementAt(view, main.head);
  if (!spot || !element) return null;
  const line = element.closest(".md-table") ?? element;
  const cell = element.getBoundingClientRect();
  const visible = line.getBoundingClientRect();
  const left = Math.max(cell.left, visible.left);
  const right = Math.min(cell.right, visible.right);
  if (right <= left) return null;
  return {
    box: boxWithin(container, new DOMRect(left, cell.top, right - left, cell.height)),
    row: spot.position.row,
    column: spot.position.column,
    rowCount: spot.table.body.length,
    columnCount: spot.table.header.cells.length,
    align: spot.table.aligns[spot.position.column] ?? "none",
  };
}

export function useDocumentEditor(options: DocumentEditorOptions) {
  const {
    editorRef,
    documentRef,
    viewRef,
    documentId,
    comments,
    pendingRange,
    activeCommentId,
    hoveredCommentId,
    focusTick,
    diffMarks,
    imageUrls,
    find,
    layoutKey,
  } = options;
  const hostRef = useRef<HTMLElement | null>(null);
  const optionsRef = useRef(options);
  const frameRef = useRef(0);
  const [cellSpot, setCellSpot] = useState<CellSpot | null>(null);
  const [blinkingId, setBlinkingId] = useState<number | null>(null);
  const isCellMenuOpenRef = useRef(false);

  useLayoutEffect(() => {
    optionsRef.current = options;
  });

  const measureCell = useCallback(() => {
    const view = editorRef.current;
    const container = documentRef.current;
    if (!view || !container || isCellMenuOpenRef.current) return;
    setCellSpot(cellSpotIn(view, container));
  }, [documentRef, editorRef]);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    function measure() {
      frameRef.current = 0;
      const view = editorRef.current;
      const container = documentRef.current;
      if (!view || !container) return;
      optionsRef.current.onSelect(selectionIn(view, container));
      measureCell();
    }

    const events: EditorEvents = {
      onEdits: (edits) => optionsRef.current.onType(edits),
      onMarkupRefused: () => optionsRef.current.onMarkupRefused(),
      onCommentClick: (id) => optionsRef.current.onCommentClick(id),
      onEscape: () => {
        const { find: openFind } = optionsRef.current;
        if (openFind.isOpen) openFind.close();
        return openFind.isOpen;
      },
      onUpdate: (update) => {
        if (update.docChanged) {
          const depth = historyDepth(update.state);
          optionsRef.current.onHistoryChange({ canUndo: depth.undo > 0, canRedo: depth.redo > 0 });
        }
        const isMoved = update.selectionSet || update.docChanged || update.focusChanged || update.geometryChanged;
        if (isMoved && !frameRef.current) frameRef.current = window.requestAnimationFrame(measure);
      },
    };
    const view = new EditorView({
      state: EditorState.create({
        doc: viewRef.current.source,
        extensions: documentExtensions(events),
      }),
      parent: host,
    });
    editorRef.current = view;
    if (documentRef.current) documentRef.current.scrollTop = 0;
    return () => {
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      view.destroy();
      editorRef.current = null;
      setCellSpot(null);
    };
  }, [documentId, documentRef, editorRef, measureCell, viewRef]);

  useLayoutEffect(() => {
    editorRef.current?.dispatch({
      effects: setCommentMarks.of({
        marks: viewRef.current.comments,
        pending: pendingRange,
        activeId: activeCommentId,
        hoveredId: hoveredCommentId,
        blinkingId,
      }),
    });
  }, [activeCommentId, blinkingId, comments, documentId, editorRef, hoveredCommentId, pendingRange, viewRef]);

  useLayoutEffect(() => {
    editorRef.current?.dispatch({ effects: setDiffMarks.of(diffMarks) });
  }, [diffMarks, documentId, editorRef]);

  useLayoutEffect(() => {
    editorRef.current?.dispatch({ effects: setImages.of(imageUrls) });
  }, [documentId, editorRef, imageUrls]);

  const { matches, current, jump } = find;
  const currentMatch = matches[current];
  const hiddenMatch = currentMatch?.isInSyntax ? currentMatch : null;
  useLayoutEffect(() => {
    const marks: FindMarks = { matches, current };
    editorRef.current?.dispatch({
      effects: [setFindMarks.of(marks), setSpotlight.of(hiddenMatch)],
    });
  }, [current, documentId, editorRef, hiddenMatch, matches]);

  useLayoutEffect(() => {
    const view = editorRef.current;
    if (!view || !jump || jump.match.end > view.state.doc.length) return;
    view.dispatch({
      effects: EditorView.scrollIntoView(jump.match.start, {
        y: "nearest",
        yMargin: FIND_MARGIN_PX,
      }),
    });
  }, [editorRef, jump]);

  useLayoutEffect(() => {
    editorRef.current?.requestMeasure();
  }, [editorRef, layoutKey]);

  useEffect(() => {
    const view = editorRef.current;
    const container = documentRef.current;
    const comment = viewRef.current.comments.find(({ id }) => id === activeCommentId);
    if (!view || !container || !comment || focusTick === 0) return;
    let blinkTimer = 0;
    const cancelScroll = scrollToCenter(
      container,
      () => topOf(view, container, comment.start),
      MD_BUILDER_CONFIG.focusScrollMs,
      () => {
        setBlinkingId(comment.id);
        blinkTimer = window.setTimeout(() => setBlinkingId(null), MD_BUILDER_CONFIG.blinkMs);
      }
    );
    return () => {
      cancelScroll();
      if (blinkTimer) window.clearTimeout(blinkTimer);
      setBlinkingId(null);
    };
  }, [activeCommentId, documentRef, editorRef, focusTick, viewRef]);

  const setIsCellMenuOpen = useCallback(
    (isOpen: boolean) => {
      isCellMenuOpenRef.current = isOpen;
      if (!isOpen) editorRef.current?.focus();
    },
    [editorRef]
  );

  return { hostRef, cellSpot, measureCell, setIsCellMenuOpen };
}
