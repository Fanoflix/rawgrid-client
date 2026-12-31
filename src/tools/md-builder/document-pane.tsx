import type { CSSProperties, KeyboardEvent, MouseEvent, RefObject } from "react";
import { useState } from "react";
import type { EditorView } from "@codemirror/view";
import { MessageSquarePlus } from "lucide-react";

import { Kbd } from "@/components/kbd";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { COMMON_COPY } from "@/copy/common";
import { MD_BUILDER_COPY } from "@/copy/md-builder";
import { cn, MOD_KEY_LABEL } from "@/lib/utils";
import { DIFF_FLASH_DURATION_STYLE, DiffTicks } from "@/tools/md-builder/diff-ticks";
import type { TableAction } from "@/tools/md-builder/editor/table-commands";
import { runTableAction } from "@/tools/md-builder/editor/table-commands";
import { FindBar } from "@/tools/md-builder/find-bar";
import {
  CANCEL_SHORTCUT,
  COMMENT_SHORTCUT,
} from "@/tools/md-builder/lib/constants";
import type { DocumentAppearance } from "@/tools/md-builder/lib/document-appearance";
import type { ReviewDocument } from "@/tools/md-builder/lib/live-sync";
import type { TextEdit } from "@/tools/md-builder/lib/text-edit";
import { useDocumentEditor } from "@/tools/md-builder/lib/use-document-editor";
import type {
  CommentComposer,
  EditHistory,
  MdBuilderState,
  PendingSelection,
} from "@/tools/md-builder/lib/use-md-builder";
import { isSubmitShortcut } from "@/tools/md-builder/lib/utils";
import { Quote } from "@/tools/md-builder/quote";
import { TableMenu } from "@/tools/md-builder/table-menu";

const SELECTION_MENU_HALF_WIDTH_PX = 60;

interface DocumentPaneProps {
  documentRef: RefObject<HTMLDivElement | null>;
  editorRef: RefObject<EditorView | null>;
  viewRef: RefObject<ReviewDocument>;
  state: MdBuilderState;
  appearance: DocumentAppearance;
  layoutKey: string;
  onType: (edits: TextEdit[]) => void;
  onSelect: (selection: PendingSelection | null) => void;
  onHistoryChange: (history: EditHistory) => void;
  onMarkupRefused: () => void;
  onOpenComment: (id: number) => void;
  onHoverComment: (id: number | null) => void;
  onBeginComment: () => void;
  onSubmitComment: (note: string) => void;
  onCancelComment: () => void;
}

export function DocumentPane({
  documentRef,
  editorRef,
  viewRef,
  state,
  appearance,
  layoutKey,
  onType,
  onSelect,
  onHistoryChange,
  onMarkupRefused,
  onOpenComment,
  onHoverComment,
  onBeginComment,
  onSubmitComment,
  onCancelComment,
}: DocumentPaneProps) {
  const {
    composer,
    pendingSelection,
    hoveredCommentId,
    diffMarks,
    isFlashingDiff,
    isShowingLastDiff,
    find,
  } = state;
  const { hostRef, cellSpot, measureCell, setIsCellMenuOpen } = useDocumentEditor({
    editorRef,
    documentRef,
    viewRef,
    documentId: state.documentId,
    comments: state.comments,
    pendingRange: composer?.range ?? null,
    activeCommentId: state.activeCommentId,
    hoveredCommentId,
    focusTick: state.focusTick,
    diffMarks,
    imageUrls: state.imageUrls,
    find,
    layoutKey,
    onType,
    onSelect,
    onHistoryChange,
    onMarkupRefused,
    onCommentClick: onOpenComment,
  });

  function handleMouseOver(event: MouseEvent<HTMLDivElement>) {
    const mark = (event.target as HTMLElement).closest<HTMLElement>("[data-c]");
    const commentId = Number(mark?.dataset.c) || null;
    if (commentId !== hoveredCommentId) onHoverComment(commentId);
  }

  function handleBackgroundMouseDown(event: MouseEvent<HTMLElement>) {
    const editor = editorRef.current;
    if (!editor || event.target !== event.currentTarget) return;
    const isBelowText = event.clientY > editor.contentDOM.getBoundingClientRect().bottom;
    if (!isBelowText) return;
    event.preventDefault();
    editor.focus();
    editor.dispatch({ selection: { anchor: editor.state.doc.length } });
  }

  function runOnTable(action: TableAction) {
    const editor = editorRef.current;
    if (editor) runTableAction(action)(editor);
  }

  return (
    <div className="relative h-full w-full">
      <div
        ref={documentRef}
        className={cn(
          "md-canvas relative h-full w-full overflow-y-auto [contain:inline-size]",
          state.isCommentsCollapsed && "[scrollbar-width:none]",
        )}
        data-md-theme={appearance.theme}
        data-md-scheme={appearance.scheme}
        data-md-width={appearance.width}
        onMouseOver={handleMouseOver}
        onMouseLeave={() => onHoverComment(null)}
        onMouseDown={handleBackgroundMouseDown}
      >
        <article
          ref={hostRef}
          className="md-doc md-page md-editor px-4 py-3"
          style={
            {
              "--md-page-font-size": `${state.fontSize}px`,
              ...DIFF_FLASH_DURATION_STYLE,
            } as CSSProperties
          }
          data-diff-flash={isFlashingDiff && !isShowingLastDiff ? "" : undefined}
          data-diff-show={isShowingLastDiff ? "" : undefined}
          onScrollCapture={measureCell}
        />

        {cellSpot && !composer && !pendingSelection && (
          <TableMenu spot={cellSpot} onOpenChange={setIsCellMenuOpen} onAction={runOnTable} />
        )}

        {pendingSelection && !composer && (
          <div
            className="absolute z-10 flex -translate-x-1/2 shadow-md"
            style={{
              top: pendingSelection.anchor.top + pendingSelection.anchor.height + 6,
              left: Math.max(
                SELECTION_MENU_HALF_WIDTH_PX,
                pendingSelection.anchor.left + pendingSelection.anchor.width / 2,
              ),
            }}
            onMouseDown={(event) => event.preventDefault()}
          >
            <Button type="button" size="xs" onClick={onBeginComment}>
              <MessageSquarePlus />
              {MD_BUILDER_COPY.comment}
              <Kbd keys={[MOD_KEY_LABEL, COMMENT_SHORTCUT.label]} />
            </Button>
          </div>
        )}

        {composer && (
          <ComposerPopover
            composer={composer}
            onSubmit={onSubmitComment}
            onCancel={onCancelComment}
          />
        )}
      </div>
      {find.isOpen && <FindBar find={find} />}
      {(isFlashingDiff || isShowingLastDiff) && (
        <DiffTicks
          key={isShowingLastDiff ? "shown" : state.diffFlashId}
          documentRef={documentRef}
          editorRef={editorRef}
          diff={isShowingLastDiff ? diffMarks.lastDiff : diffMarks.flash}
          layoutKey={layoutKey}
          isShowing={isShowingLastDiff}
        />
      )}
    </div>
  );
}

interface ComposerPopoverProps {
  composer: CommentComposer;
  onSubmit: (note: string) => void;
  onCancel: () => void;
}

function ComposerPopover({
  composer,
  onSubmit,
  onCancel,
}: ComposerPopoverProps) {
  const [note, setNote] = useState("");
  const quote = composer.quote.replace(/\s+/g, " ").slice(0, 200);

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (isSubmitShortcut(event)) onSubmit(note);
  }

  return (
    <div
      className="absolute z-10 flex w-72 max-w-[calc(100%-1rem)] flex-col gap-1 border border-border bg-popover p-2 shadow-lg"
      style={{
        top: composer.anchor.top + composer.anchor.height + 6,
        left: Math.max(8, composer.anchor.left),
      }}
    >
      <Quote>{quote}</Quote>
      <Textarea
        autoFocus
        value={note}
        onChange={(event) => setNote(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={MD_BUILDER_COPY.commentPlaceholder}
        className="min-h-14 border-border"
      />
      <div className="flex justify-end gap-1">
        <Button type="button" variant="ghost" size="xs" onClick={onCancel}>
          {COMMON_COPY.cancel}
          <Kbd keys={[CANCEL_SHORTCUT.label]} />
        </Button>
        <Button
          type="button"
          size="xs"
          disabled={!note.trim()}
          onClick={() => onSubmit(note)}
        >
          {MD_BUILDER_COPY.comment}
          <Kbd keys={[MOD_KEY_LABEL, COMMENT_SHORTCUT.label]} />
        </Button>
      </div>
    </div>
  );
}
