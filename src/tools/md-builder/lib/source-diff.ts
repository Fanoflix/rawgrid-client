import { presentableDiff } from "@codemirror/merge";

export interface InsertedRange {
  start: number;
  end: number;
}

export interface RemovedText {
  at: number;
  text: string;
}

export interface SourceDiff {
  insertions: InsertedRange[];
  removals: RemovedText[];
}

export interface DiffMarks {
  lastDiff: SourceDiff | null;
  flash: SourceDiff | null;
}

const DIFF_CONFIG = { scanLimit: 500, timeout: 1000 };

export const NO_DIFF_MARKS: DiffMarks = { lastDiff: null, flash: null };

export function sourceDiff(before: string, after: string): SourceDiff {
  const insertions: InsertedRange[] = [];
  const removals: RemovedText[] = [];
  if (before === after) return { insertions, removals };
  for (const change of presentableDiff(before, after, DIFF_CONFIG)) {
    if (change.toB > change.fromB) {
      insertions.push({ start: change.fromB, end: change.toB });
    }
    if (change.toA > change.fromA) {
      removals.push({
        at: change.fromB,
        text: before.slice(change.fromA, change.toA),
      });
    }
  }
  return { insertions, removals };
}

export function hasSourceChanges(diff: SourceDiff | null) {
  return Boolean(diff && (diff.insertions.length || diff.removals.length));
}

export interface ChangedPassage {
  before: string;
  after: string;
}

function lineStart(text: string, position: number) {
  return text.lastIndexOf("\n", position - 1) + 1;
}

function lineEnd(text: string, position: number) {
  const end = text.indexOf("\n", position);
  return end < 0 ? text.length : end;
}

export function changedPassages(before: string, after: string): ChangedPassage[] {
  const passages: { fromA: number; toA: number; fromB: number; toB: number }[] = [];
  for (const change of presentableDiff(before, after, DIFF_CONFIG)) {
    const fromA = lineStart(before, change.fromA);
    const toA = lineEnd(before, change.toA);
    const fromB = lineStart(after, change.fromB);
    const toB = lineEnd(after, change.toB);
    const previous = passages[passages.length - 1];
    if (previous && (fromA <= previous.toA || fromB <= previous.toB)) {
      previous.toA = Math.max(previous.toA, toA);
      previous.toB = Math.max(previous.toB, toB);
    } else passages.push({ fromA, toA, fromB, toB });
  }
  return passages.map(({ fromA, toA, fromB, toB }) => ({
    before: before.slice(fromA, toA).trim(),
    after: after.slice(fromB, toB).trim(),
  }));
}
