import { presentableDiff } from "@codemirror/merge";

import type { ReviewComment } from "@/tools/md-builder/lib/critic-markup";
import { sortComments } from "@/tools/md-builder/lib/critic-markup";
import {
  firstBlockRange,
  mapPosition,
  spansBlocks,
  type SourceChange,
} from "@/tools/md-builder/lib/source-change";

export interface CommentAnchor {
  id: number;
  start: number;
  end: number;
}

export interface TextEdit {
  start: number;
  before: string;
  after: string;
  anchors: CommentAnchor[];
}

export interface TextRange {
  start: number;
  end: number;
}

interface EditableDocument {
  source: string;
  comments: ReviewComment[];
}

const DIFF_CONFIG = { scanLimit: 500, timeout: 200 };

export function editChange(edit: TextEdit): SourceChange {
  return {
    from: edit.start,
    to: edit.start + edit.before.length,
    insertLength: edit.after.length,
  };
}

function preciseChanges(edit: TextEdit): SourceChange[] {
  return presentableDiff(edit.before, edit.after, DIFF_CONFIG).map((change) => ({
    from: edit.start + change.fromA,
    to: edit.start + change.toA,
    insertLength: change.toB - change.fromB,
  }));
}

function mapStart(position: number, changes: SourceChange[]) {
  let shift = 0;
  for (const change of changes) {
    if (position < change.from) break;
    const isInsertion = change.from === change.to;
    if (position === change.from && !isInsertion) break;
    if (position < change.to) return change.from + shift + change.insertLength;
    shift += change.insertLength - (change.to - change.from);
  }
  return position + shift;
}

function mapEnd(position: number, changes: SourceChange[]) {
  let shift = 0;
  for (const change of changes) {
    if (position <= change.from) break;
    if (position < change.to) return change.from + shift;
    shift += change.insertLength - (change.to - change.from);
  }
  return position + shift;
}

function replacementCovering(range: TextRange, changes: SourceChange[]): TextRange | null {
  let shift = 0;
  for (const change of changes) {
    const isCovered =
      change.to > change.from && range.start >= change.from && range.end <= change.to;
    if (isCovered) {
      return { start: change.from + shift, end: change.from + shift + change.insertLength };
    }
    shift += change.insertLength - (change.to - change.from);
  }
  return null;
}

function mapRange(range: TextRange, changes: SourceChange[]): TextRange {
  if (range.start === range.end) {
    const position = mapEnd(range.start, changes);
    return { start: position, end: position };
  }
  const replacement = replacementCovering(range, changes);
  if (replacement) return replacement;
  const start = mapStart(range.start, changes);
  return { start, end: Math.max(start, mapEnd(range.end, changes)) };
}

export function mapRangeThroughEdit<T extends TextRange>(range: T, edit: TextEdit): T {
  return { ...range, ...mapRange(range, preciseChanges(edit)) };
}

export function mapPositionThroughEdit(position: number, edit: TextEdit) {
  return mapEnd(position, preciseChanges(edit));
}

function isFreePoint(position: number, others: TextRange[]) {
  return others.every(
    (other) => other.end !== position && !(other.start < position && other.end > position)
  );
}

function nearestFreePoint(position: number, others: TextRange[], length: number) {
  for (let distance = 0; distance <= length; distance++) {
    const candidates = [position + distance, position - distance];
    const free = candidates.find(
      (candidate) => candidate >= 0 && candidate <= length && isFreePoint(candidate, others)
    );
    if (free !== undefined) return free;
  }
  return position;
}

function separateComments(comments: ReviewComment[], sourceLength: number) {
  const ranges: ReviewComment[] = [];
  let previousEnd = 0;
  for (const comment of sortComments(comments)) {
    const start = Math.max(comment.start, previousEnd);
    const end = Math.max(comment.end, start);
    ranges.push({ ...comment, start, end });
    previousEnd = end;
  }
  const settled = ranges.filter((comment) => comment.end > comment.start);
  for (const point of ranges.filter((comment) => comment.end === comment.start)) {
    const position = nearestFreePoint(point.start, settled, sourceLength);
    settled.push({ ...point, start: position, end: position });
  }
  const byId = new Map(settled.map((comment) => [comment.id, comment]));
  return comments.map((comment) => byId.get(comment.id) ?? comment);
}

function withinOneBlock(comment: ReviewComment, source: string): ReviewComment {
  const text = source.slice(comment.start, comment.end);
  if (!spansBlocks(text)) return comment;
  const block = firstBlockRange(text);
  return { ...comment, start: comment.start + block.start, end: comment.start + block.end };
}

export function applyTextEdit<T extends EditableDocument>(doc: T, edit: TextEdit): T | null {
  const { from, to } = editChange(edit);
  if (from < 0 || doc.source.slice(from, to) !== edit.before) return null;
  const source = doc.source.slice(0, from) + edit.after + doc.source.slice(to);
  const changes = preciseChanges(edit);
  const anchorsById = new Map(edit.anchors.map((anchor) => [anchor.id, anchor]));
  const comments = doc.comments.map((comment) => {
    const anchor = anchorsById.get(comment.id);
    if (anchor) return { ...comment, start: from + anchor.start, end: from + anchor.end };
    if (comment.end < from || comment.start > to) return { ...comment, ...mapRange(comment, changes) };
    return withinOneBlock({ ...comment, ...mapRange(comment, changes) }, source);
  });
  return { ...doc, source, comments: separateComments(comments, source.length) };
}

export function mergeTextEdits(first: TextEdit, second: TextEdit): TextEdit | null {
  const firstEnd = first.start + first.after.length;
  const secondEnd = second.start + second.before.length;
  if (second.start > firstEnd || secondEnd < first.start) return null;
  const offset = second.start - first.start;
  const removedBefore = second.before.slice(0, Math.max(0, -offset));
  const removedAfter = secondEnd > firstEnd ? second.before.slice(firstEnd - second.start) : "";
  return {
    start: Math.min(first.start, second.start),
    before: removedBefore + first.before + removedAfter,
    after:
      first.after.slice(0, Math.max(0, offset)) +
      second.after +
      first.after.slice(Math.max(0, offset + second.before.length)),
    anchors: [],
  };
}

export function anchorsWithin(doc: EditableDocument, start: number, length: number): CommentAnchor[] {
  return doc.comments
    .filter((comment) => comment.start >= start && comment.end <= start + length)
    .map((comment) => ({
      id: comment.id,
      start: comment.start - start,
      end: comment.end - start,
    }));
}

function isApart(edit: TextEdit, change: SourceChange) {
  const own = editChange(edit);
  if (own.from === change.from) return false;
  return change.to <= own.from || change.from >= own.to;
}

export function mapEditThroughChange<T extends TextEdit>(edit: T, change: SourceChange): T | null {
  if (!isApart(edit, change)) return null;
  const start = mapPosition(edit.start, change);
  return start === null ? null : { ...edit, start };
}

export function mapChangeThroughEdit(change: SourceChange, edit: TextEdit): SourceChange {
  const own = editChange(edit);
  if (change.to <= own.from) return change;
  const shift = own.insertLength - (own.to - own.from);
  return { ...change, from: change.from + shift, to: change.to + shift };
}
