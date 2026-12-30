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
