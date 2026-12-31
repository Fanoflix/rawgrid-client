import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { MD_BUILDER_CONFIG } from "@/tools/md-builder/lib/constants";
import type { DiffMarks, SourceDiff } from "@/tools/md-builder/lib/source-diff";
import {
  hasSourceChanges,
  sourceDiff,
} from "@/tools/md-builder/lib/source-diff";
import type { TextEdit } from "@/tools/md-builder/lib/text-edit";
import {
  mapPositionThroughEdit,
  mapRangeThroughEdit,
} from "@/tools/md-builder/lib/text-edit";

function carryDiff(diff: SourceDiff | null, edit: TextEdit): SourceDiff | null {
  if (!diff) return null;
  const carried = {
    insertions: diff.insertions
      .map((insertion) => mapRangeThroughEdit(insertion, edit))
      .filter((insertion) => insertion.end > insertion.start),
    removals: diff.removals.map((removal) => ({
      ...removal,
      at: mapPositionThroughEdit(removal.at, edit),
    })),
  };
  return hasSourceChanges(carried) ? carried : null;
}

function carryBase(base: string | null, edit: TextEdit) {
  if (base === null || !edit.before) return base;
  const at = base.indexOf(edit.before);
  const isUnique = at >= 0 && base.indexOf(edit.before, at + 1) < 0;
  return isUnique
    ? base.slice(0, at) + edit.after + base.slice(at + edit.before.length)
    : base;
}

function isPageVisible() {
  return document.visibilityState === "visible";
}

export function useSourceDiff() {
  const [lastDiff, setLastDiff] = useState<SourceDiff | null>(null);
  const [flashDiff, setFlashDiff] = useState<SourceDiff | null>(null);
  const [isFlashing, setIsFlashing] = useState(false);
  const [isShowingLastDiff, setIsShowingLastDiff] = useState(false);
  const [flashId, setFlashId] = useState(0);

  const turnBaseRef = useRef<string | null>(null);
  const flashBaseRef = useRef<string | null>(null);
  const latestSourceRef = useRef("");
  const flashTimerRef = useRef<number | null>(null);

  const clearFlashTimer = useCallback(() => {
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = null;
  }, []);

  const startPendingFlash = useCallback(() => {
    const base = flashBaseRef.current;
    if (base === null) return;
    flashBaseRef.current = null;
    const diff = sourceDiff(base, latestSourceRef.current);
    if (!hasSourceChanges(diff)) return;
    clearFlashTimer();
    setFlashDiff(diff);
    setFlashId((current) => current + 1);
    setIsFlashing(true);
    flashTimerRef.current = window.setTimeout(() => {
      flashTimerRef.current = null;
      setIsFlashing(false);
    }, MD_BUILDER_CONFIG.diffFlashMs);
  }, [clearFlashTimer]);

  const recordChange = useCallback(
    (before: string, after: string) => {
      if (before === after) return;
      if (turnBaseRef.current === null) turnBaseRef.current = before;
      if (flashBaseRef.current === null) flashBaseRef.current = before;
      latestSourceRef.current = after;
      const turnDiff = sourceDiff(turnBaseRef.current, after);
      setLastDiff(hasSourceChanges(turnDiff) ? turnDiff : null);
      if (isPageVisible()) startPendingFlash();
      else setFlashDiff(null);
    },
    [startPendingFlash]
  );

  const carryTextEdit = useCallback((edit: TextEdit) => {
    turnBaseRef.current = carryBase(turnBaseRef.current, edit);
    flashBaseRef.current = carryBase(flashBaseRef.current, edit);
    setLastDiff((current) => carryDiff(current, edit));
    setFlashDiff((current) => carryDiff(current, edit));
  }, []);

  const endTurn = useCallback(() => {
    turnBaseRef.current = null;
  }, []);

  const recordReload = useCallback(
    (before: string, after: string) => {
      endTurn();
      recordChange(before, after);
      endTurn();
    },
    [endTurn, recordChange]
  );

  const resetDiffs = useCallback(() => {
    clearFlashTimer();
    turnBaseRef.current = null;
    flashBaseRef.current = null;
    setLastDiff(null);
    setFlashDiff(null);
    setIsFlashing(false);
    setIsShowingLastDiff(false);
  }, [clearFlashTimer]);

  const toggleLastDiff = useCallback(() => {
    setIsShowingLastDiff((current) => !current);
  }, []);

  useEffect(() => {
    function flashWhenVisible() {
      if (isPageVisible()) startPendingFlash();
    }
    document.addEventListener("visibilitychange", flashWhenVisible);
    return () => document.removeEventListener("visibilitychange", flashWhenVisible);
  }, [startPendingFlash]);

  useEffect(() => clearFlashTimer, [clearFlashTimer]);

  const diffMarks = useMemo<DiffMarks>(
    () => ({ lastDiff, flash: flashDiff }),
    [flashDiff, lastDiff]
  );

  return {
    diffMarks,
    hasLastDiff: lastDiff !== null,
    isFlashing,
    flashId,
    isShowingLastDiff: isShowingLastDiff && lastDiff !== null,
    recordChange,
    recordReload,
    carryTextEdit,
    endTurn,
    resetDiffs,
    toggleLastDiff,
  };
}
