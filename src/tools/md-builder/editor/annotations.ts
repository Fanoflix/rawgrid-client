import { invertedEffects } from "@codemirror/commands";
import type { ChangeDesc, EditorState, Range } from "@codemirror/state";
import { StateEffect, StateField } from "@codemirror/state";
import type { DecorationSet } from "@codemirror/view";
import { Decoration, EditorView } from "@codemirror/view";

import { clampToCell, tableSpotAt } from "@/tools/md-builder/editor/navigation";
import {
  CutWidget,
  PointWidget,
  RemovedTextWidget,
} from "@/tools/md-builder/editor/widgets";
import type { DiffMarks, SourceDiff } from "@/tools/md-builder/lib/source-diff";
import { NO_DIFF_MARKS } from "@/tools/md-builder/lib/source-diff";
import type { TextRange } from "@/tools/md-builder/lib/text-edit";

export interface CommentMark extends TextRange {
  id: number;
}

export interface CommentMarks {
  marks: readonly CommentMark[];
  pending: TextRange | null;
  activeId: number | null;
  hoveredId: number | null;
  blinkingId: number | null;
}

export interface FindMarks {
  matches: readonly TextRange[];
  current: number;
}

export const NO_COMMENT_MARKS: CommentMarks = {
  marks: [],
  pending: null,
  activeId: null,
  hoveredId: null,
  blinkingId: null,
};

export const setCommentMarks = StateEffect.define<CommentMarks>();
export const setDiffMarks = StateEffect.define<DiffMarks>();
export const setFindMarks = StateEffect.define<FindMarks>();

const PENDING_ID = 0;

export const placeComments = StateEffect.define<readonly CommentMark[]>({
  map: (marks, changes) => marks.map((mark) => mapRange(mark, changes)),
});

function withPlaced(comments: CommentMarks, placed: readonly CommentMark[]): CommentMarks {
  const byId = new Map(placed.map((mark) => [mark.id, mark]));
  return {
    ...comments,
    marks: comments.marks.map((mark) => byId.get(mark.id) ?? mark),
  };
}

const restoreCommentsOnUndo = invertedEffects.of((transaction) => {
  if (!transaction.docChanged) return [];
  const { marks } = transaction.startState.field(commentsField).comments;
  const touched = marks.filter((mark) =>
    transaction.changes.touchesRange(mark.start, mark.end)
  );
  return touched.length ? [placeComments.of(touched)] : [];
});

function mapRange<T extends TextRange>(range: T, changes: ChangeDesc): T {
  if (range.start === range.end) {
    const position = changes.mapPos(range.start, -1);
    return { ...range, start: position, end: position };
  }
  const start = changes.mapPos(range.start, 1);
  return { ...range, start, end: Math.max(start, changes.mapPos(range.end, -1)) };
}

function commentClass(comments: CommentMarks, id: number) {
  return [
    id === comments.activeId ? "md-active" : "",
    id === comments.hoveredId ? "md-hovered" : "",
    id === comments.blinkingId ? "md-blink" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function commentDecorations(comments: CommentMarks): DecorationSet {
  const ranges: Range<Decoration>[] = comments.marks.map(({ id, start, end }) => {
    const states = commentClass(comments, id);
    if (start === end) {
      return Decoration.widget({
        widget: new PointWidget(id, `md-pt ${states}`.trim()),
        side: 1,
      }).range(start);
    }
    return Decoration.mark({
      class: `md-hl ${states}`.trim(),
      attributes: { "data-c": String(id) },
    }).range(start, end);
  });
  const { pending } = comments;
  if (pending && pending.end > pending.start) {
    ranges.push(
      Decoration.mark({
        class: "md-hl md-pending",
        attributes: { "data-c": String(PENDING_ID) },
      }).range(pending.start, pending.end)
    );
  }
  return Decoration.set(ranges, true);
}

export const commentsField = StateField.define<{
  comments: CommentMarks;
  decorations: DecorationSet;
}>({
  create: () => ({ comments: NO_COMMENT_MARKS, decorations: Decoration.none }),
  update(value, transaction) {
    let { comments } = value;
    if (transaction.docChanged) {
      comments = {
        ...comments,
        marks: comments.marks.map((mark) => mapRange(mark, transaction.changes)),
        pending: comments.pending && mapRange(comments.pending, transaction.changes),
      };
    }
    for (const effect of transaction.effects) {
      if (effect.is(setCommentMarks)) comments = effect.value;
      if (effect.is(placeComments)) comments = withPlaced(comments, effect.value);
    }
    return comments === value.comments
      ? value
      : { comments, decorations: commentDecorations(comments) };
  },
  provide: (field) =>
    EditorView.decorations.from(field, (value) => value.decorations),
});

function visiblePosition(state: EditorState, position: number) {
  const spot = tableSpotAt(state, position);
  return spot ? clampToCell(spot.cell, position) : position;
}

function layerDecorations(
  state: EditorState,
  diff: SourceDiff | null,
  insertedClass: string,
  removal: (text: string) => Decoration
) {
  if (!diff) return [];
  const { length } = state.doc;
  const insertions = diff.insertions
    .filter((insertion) => insertion.end > insertion.start && insertion.end <= length)
    .map((insertion) =>
      Decoration.mark({ class: insertedClass }).range(insertion.start, insertion.end)
    );
  const removals = diff.removals
    .filter((removed) => removed.at <= length && removed.text.trim())
    .map((removed) => removal(removed.text).range(visiblePosition(state, removed.at)));
  return [...insertions, ...removals];
}

function diffDecorations(state: EditorState, marks: DiffMarks) {
  return Decoration.set(
    [
      ...layerDecorations(state, marks.lastDiff, "md-diff-ins", (text) =>
        Decoration.widget({ widget: new RemovedTextWidget(text), side: -1 })
      ),
      ...layerDecorations(state, marks.flash, "md-diff-new", () =>
        Decoration.widget({ widget: new CutWidget(), side: -1 })
      ),
    ],
    true
  );
}

const diffField = StateField.define<{ marks: DiffMarks; decorations: DecorationSet }>({
  create: () => ({ marks: NO_DIFF_MARKS, decorations: Decoration.none }),
  update(value, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setDiffMarks)) {
        return {
          marks: effect.value,
          decorations: diffDecorations(transaction.state, effect.value),
        };
      }
    }
    if (!transaction.docChanged) return value;
    return { ...value, decorations: value.decorations.map(transaction.changes) };
  },
  provide: (field) =>
    EditorView.decorations.from(field, (value) => value.decorations),
});

const MATCH = Decoration.mark({ class: "md-find" });
const CURRENT_MATCH = Decoration.mark({ class: "md-find md-find-current" });

const findField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setFindMarks)) {
        const { matches, current } = effect.value;
        const { length } = transaction.state.doc;
        return Decoration.set(
          matches
            .filter((match) => match.end <= length)
            .map((match, index) =>
              (index === current ? CURRENT_MATCH : MATCH).range(match.start, match.end)
            )
        );
      }
    }
    return decorations.map(transaction.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});

export const annotations = [findField, commentsField, diffField, restoreCommentsOnUndo];
