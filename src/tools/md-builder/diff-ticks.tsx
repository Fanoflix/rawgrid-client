import type { CSSProperties, RefObject } from "react";
import { useEffect, useState } from "react";
import type { EditorView } from "@codemirror/view";

import { MD_BUILDER_COPY } from "@/copy/md-builder";
import { cn } from "@/lib/utils";
import { topOf } from "@/tools/md-builder/editor/geometry";
import { MD_BUILDER_CONFIG } from "@/tools/md-builder/lib/constants";
import type { SourceDiff } from "@/tools/md-builder/lib/source-diff";

export const DIFF_FLASH_DURATION_STYLE = {
  "--md-diff-flash-duration": `${MD_BUILDER_CONFIG.diffFlashMs}ms`,
} as CSSProperties;

const TICK_BUCKETS = 200;

interface DiffTick {
  key: string;
  ratio: number;
  isRemoval: boolean;
}

interface DiffTicksProps {
  documentRef: RefObject<HTMLDivElement | null>;
  editorRef: RefObject<EditorView | null>;
  diff: SourceDiff | null;
  layoutKey: string;
  isShowing: boolean;
}

export function DiffTicks({ documentRef, editorRef, diff, layoutKey, isShowing }: DiffTicksProps) {
  const [ticks, setTicks] = useState<DiffTick[]>([]);
  const [scrollbarWidth, setScrollbarWidth] = useState(0);

  useEffect(() => {
    const container = documentRef.current;
    if (!container) return;

    function measure() {
      const editor = editorRef.current;
      if (!editor) return;
      const scrollHeight = container!.scrollHeight || 1;
      const seen = new Set<string>();
      const measured: DiffTick[] = [];
      const addTick = (position: number, isRemoval: boolean) => {
        const ratio = topOf(editor, container!, position) / scrollHeight;
        const key = `${Math.round(ratio * TICK_BUCKETS)}-${isRemoval}`;
        if (seen.has(key)) return;
        seen.add(key);
        measured.push({ key, ratio, isRemoval });
      };
      diff?.insertions.forEach(({ start }) => addTick(start, false));
      diff?.removals.forEach(({ at, text }) => {
        if (text.trim()) addTick(at, true);
      });
      setTicks(measured);
      setScrollbarWidth(container!.offsetWidth - container!.clientWidth);
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [diff, documentRef, editorRef, layoutKey]);

  function scrollToTick(ratio: number) {
    const container = documentRef.current;
    if (!container) return;
    container.scrollTo({
      top: Math.max(
        0,
        ratio * container.scrollHeight - container.clientHeight / 2,
      ),
      behavior: "smooth",
    });
  }

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-y-0 w-1.5",
        !isShowing && "md-diff-ticks-flash",
      )}
      style={{ right: scrollbarWidth, ...DIFF_FLASH_DURATION_STYLE }}
    >
      {ticks.map((tick) => (
        <button
          key={tick.key}
          type="button"
          tabIndex={-1}
          aria-label={MD_BUILDER_COPY.lastDiff.jumpToChange}
          onClick={() => scrollToTick(tick.ratio)}
          style={{ top: `${tick.ratio * 100}%` }}
          className={cn(
            "pointer-events-auto absolute right-0 h-1 w-full cursor-pointer",
            tick.isRemoval ? "bg-(--diff-removed)" : "bg-(--diff-added)",
          )}
        />
      ))}
    </div>
  );
}
