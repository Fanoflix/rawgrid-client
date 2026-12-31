import type { MouseEvent, PointerEvent as ReactPointerEvent, RefObject } from "react";
import { useEffect, useRef, useState } from "react";
import type { EditorView } from "@codemirror/view";
import { ChevronLeft } from "lucide-react";

import { MD_BUILDER_COPY } from "@/copy/md-builder";
import { cn } from "@/lib/utils";
import { topOf } from "@/tools/md-builder/editor/geometry";
import type { ReviewComment } from "@/tools/md-builder/lib/critic-markup";

interface CommentMarker {
  id: number;
  ratio: number;
}

interface CommentMinimapProps {
  documentRef: RefObject<HTMLDivElement | null>;
  editorRef: RefObject<EditorView | null>;
  layoutKey: string;
  comments: ReviewComment[];
  activeCommentId: number | null;
  newThreadIds: number[];
  onFocusComment: (id: number | null) => void;
  onExpand: () => void;
}

interface MinimapViewport {
  top: number;
  height: number;
}

export function CommentMinimap({
  documentRef,
  editorRef,
  layoutKey,
  comments,
  activeCommentId,
  newThreadIds,
  onFocusComment,
  onExpand,
}: CommentMinimapProps) {
  const [markers, setMarkers] = useState<CommentMarker[]>([]);
  const [viewport, setViewport] = useState<MinimapViewport>({
    top: 0,
    height: 1,
  });
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = documentRef.current;
    if (!container) return;

    function measure() {
      const editor = editorRef.current;
      if (!editor) return;
      const scrollHeight = container!.scrollHeight || 1;
      setViewport({
        top: container!.scrollTop / scrollHeight,
        height: Math.min(1, container!.clientHeight / scrollHeight),
      });
      setMarkers(
        comments.map((comment) => ({
          id: comment.id,
          ratio: topOf(editor, container!, comment.start) / scrollHeight,
        })),
      );
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    if (container.firstElementChild) observer.observe(container.firstElementChild);
    container.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      container.removeEventListener("scroll", measure);
    };
  }, [comments, documentRef, editorRef, layoutKey]);

  function scrollRatio(ratio: number) {
    const container = documentRef.current;
    if (!container) return;
    const centered =
      ratio * container.scrollHeight - container.clientHeight / 2;
    container.scrollTop = Math.max(0, centered);
  }

  function handleTrackClick(event: MouseEvent<HTMLDivElement>) {
    const track = trackRef.current;
    if (!track || event.target !== track) return;
    const { top, height } = track.getBoundingClientRect();
    scrollRatio((event.clientY - top) / height);
  }

  function handleThumbPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const container = documentRef.current;
    const track = trackRef.current;
    if (!container || !track) return;
    event.preventDefault();
    const startY = event.clientY;
    const startScrollTop = container.scrollTop;
    const scale = container.scrollHeight / track.getBoundingClientRect().height;

    function handleMove(moveEvent: PointerEvent) {
      container!.scrollTop =
        startScrollTop + (moveEvent.clientY - startY) * scale;
    }
    function handleUp() {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    }
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
  }

  function handleMarkerClick(commentId: number) {
    onFocusComment(commentId);
  }

  return (
    <div className="flex w-4 shrink-0 flex-col border-l border-border">
      <button
        type="button"
        onClick={onExpand}
        aria-label={MD_BUILDER_COPY.expandComments}
        className="flex h-7 shrink-0 cursor-pointer items-center justify-center border-b border-border text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <ChevronLeft />
      </button>
      <div
        ref={trackRef}
        className="relative min-h-0 flex-1"
        onClick={handleTrackClick}
      >
        <div
          onPointerDown={handleThumbPointerDown}
          style={{
            top: `${viewport.top * 100}%`,
            height: `${viewport.height * 100}%`,
          }}
          className="absolute left-0 w-full cursor-grab bg-foreground/15 hover:bg-foreground/25 active:cursor-grabbing"
        />
        {markers.map((marker) => (
          <button
            key={marker.id}
            type="button"
            onClick={() => handleMarkerClick(marker.id)}
            aria-label={MD_BUILDER_COPY.commentNumber(marker.id)}
            style={{ top: `${marker.ratio * 100}%` }}
            className="group/marker absolute left-0 flex h-3 w-full -translate-y-1/2 cursor-pointer items-center"
          >
            <span
              className={cn(
                "h-0.5 w-full transition-[height,background-color]",
                "bg-primary/80 group-hover/marker:bg-primary",
                newThreadIds.includes(marker.id) && "h-1 bg-foreground",
                marker.id === activeCommentId && "h-1 bg-primary",
              )}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
