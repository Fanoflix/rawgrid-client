import type { RefObject } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { EditorView } from "@codemirror/view";

import { topOf } from "@/tools/md-builder/editor/geometry";
import { MD_BUILDER_CONFIG } from "@/tools/md-builder/lib/constants";
import type { OutlineEntry } from "@/tools/md-builder/lib/document-outline";
import { scrollToStart } from "@/tools/md-builder/lib/utils";

const READING_LINE_PX = 48;
const BOTTOM_TOLERANCE_PX = 2;

function headingAtReadingLine(
  container: HTMLElement,
  editor: EditorView,
  entries: OutlineEntry[]
) {
  const { scrollTop, clientHeight, scrollHeight } = container;
  const isAtBottom =
    scrollTop > 0 && scrollTop + clientHeight >= scrollHeight - BOTTOM_TOLERANCE_PX;
  if (isAtBottom) return entries.at(-1)?.start ?? null;
  const readingLine = scrollTop + READING_LINE_PX;
  const passed = entries.filter((entry) => topOf(editor, container, entry.start) <= readingLine);
  return (passed.at(-1) ?? entries[0])?.start ?? null;
}

export function useActiveHeading(
  documentRef: RefObject<HTMLElement | null>,
  editorRef: RefObject<EditorView | null>,
  entries: OutlineEntry[]
) {
  const [activeStart, setActiveStart] = useState<number | null>(null);
  const isJumpingRef = useRef(false);

  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      const container = documentRef.current;
      const editor = editorRef.current;
      if (container && editor && !isJumpingRef.current) {
        setActiveStart(headingAtReadingLine(container, editor, entries));
      }
    }
    function scheduleUpdate(event?: Event) {
      if (event && event.target !== documentRef.current) return;
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    scheduleUpdate();
    document.addEventListener("scroll", scheduleUpdate, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", scheduleUpdate, { capture: true });
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [documentRef, editorRef, entries]);

  const jumpTo = useCallback(
    (start: number) => {
      const container = documentRef.current;
      const editor = editorRef.current;
      if (!container || !editor) return;
      isJumpingRef.current = true;
      setActiveStart(start);
      scrollToStart(
        container,
        () => topOf(editor, container, start),
        MD_BUILDER_CONFIG.focusScrollMs,
        () => {
          window.requestAnimationFrame(() =>
            window.requestAnimationFrame(() => {
              isJumpingRef.current = false;
            })
          );
        }
      );
    },
    [documentRef, editorRef]
  );

  return { activeStart, jumpTo };
}
