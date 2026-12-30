import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useToolState } from "@/lib/use-tool-state";
import {
  TIMER_CONFIG,
  type TimePart,
  type TimerInput,
} from "@/tools/timer/lib/constants";
import {
  DEFAULT_TIMER_SOUND,
  isTimerSoundId,
  type TimerSoundId,
} from "@/tools/timer/lib/sounds";
import {
  claimAlarm,
  readTimerRun,
  subscribeTimerRun,
  writeTimerRun,
  type TimerRun,
} from "@/tools/timer/lib/timer-run-storage";
import {
  formatDurationParts,
  parseDurationParts,
  parseLegacyDurationString,
  playTimerSound,
} from "@/tools/timer/lib/utils";

export type TimerStatus = "idle" | "running" | "paused";

export interface TimerState {
  input: TimerInput;
  remainingMs: number;
  totalMs: number;
  status: TimerStatus;
}

function sanitizeHoursPart(value: string) {
  return value.replace(/\D/g, "").slice(0, 4);
}

function sanitizeTwoDigitPart(value: string) {
  return value.replace(/\D/g, "").slice(0, 2);
}

function padTwoDigitPart(value: string) {
  if (!value) return "00";
  return value.padStart(2, "0");
}

function normalizeInput(value?: Partial<TimerInput> | null): TimerInput {
  return {
    hours: padTwoDigitPart(sanitizeHoursPart(value?.hours ?? "")),
    minutes: padTwoDigitPart(sanitizeTwoDigitPart(value?.minutes ?? "")),
    seconds: padTwoDigitPart(sanitizeTwoDigitPart(value?.seconds ?? "")),
  };
}

function serializeInput(value: TimerInput) {
  return JSON.stringify(value);
}

function deserializeInput(value: string) {
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(value);
  } catch {
    parsed = null;
  }
  if (parsed && typeof parsed === "object") {
    return normalizeInput(parsed as Partial<TimerInput>);
  }
  const legacyMs = parseLegacyDurationString(
    typeof parsed === "number" ? String(parsed) : value
  );
  if (legacyMs === null) return TIMER_CONFIG.defaultInput;
  return formatDurationParts(legacyMs);
}

function serializeSound(value: TimerSoundId) {
  return value;
}

function deserializeSound(value: string): TimerSoundId {
  return isTimerSoundId(value) ? value : DEFAULT_TIMER_SOUND;
}

interface RestoredTimer {
  status: TimerStatus;
  remainingMs: number;
  totalMs: number;
  endTime: number | null;
  justFinished: boolean;
}

function restoreTimer(run: TimerRun | null, now: number): RestoredTimer {
  if (run?.status === "running" && run.endTime > now) {
    return {
      status: "running",
      remainingMs: run.endTime - now,
      totalMs: run.totalMs,
      endTime: run.endTime,
      justFinished: false,
    };
  }
  if (run?.status === "paused") {
    return {
      status: "paused",
      remainingMs: run.remainingMs,
      totalMs: run.totalMs,
      endTime: null,
      justFinished: false,
    };
  }
  const finishedAt = run ? ("endTime" in run ? run.endTime : null) : null;
  return {
    status: "idle",
    remainingMs: 0,
    totalMs: 0,
    endTime: null,
    justFinished:
      finishedAt !== null && now - finishedAt < TIMER_CONFIG.finishFlashMs,
  };
}

export function useTimer() {
  const { value: input, setValue: setInput } = useToolState<TimerInput>({
    tool: "timer",
    initialValue: TIMER_CONFIG.defaultInput,
    serialize: serializeInput,
    deserialize: deserializeInput,
  });

  const [remainingMs, setRemainingMs] = useState(0);
  const [totalMs, setTotalMs] = useState(0);
  const [status, setStatus] = useState<TimerStatus>("idle");
  const [justFinished, setJustFinished] = useState(false);
  const { value: soundId, setValue: setSoundIdState } =
    useToolState<TimerSoundId>({
      tool: "timer:sound",
      initialValue: DEFAULT_TIMER_SOUND,
      serialize: serializeSound,
      deserialize: deserializeSound,
    });
  // Read through a ref so a sound change mid-run doesn't rebuild the interval.
  const soundIdRef = useRef(soundId);
  useEffect(() => {
    soundIdRef.current = soundId;
  }, [soundId]);
  const [endTime, setEndTimeState] = useState<number | null>(null);
  const endTimeRef = useRef<number | null>(null);
  const setEndTime = useCallback((value: number | null) => {
    endTimeRef.current = value;
    setEndTimeState(value);
  }, []);
  const intervalRef = useRef<number | null>(null);

  const clearIntervalRef = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Reaching zero returns the timer to its idle state so the entered duration is
  // sitting there ready to run again; the flash is what signals that it fired.
  const finish = useCallback(() => {
    const endTime = endTimeRef.current;
    clearIntervalRef();
    setEndTime(null);
    setRemainingMs(0);
    setTotalMs(0);
    setStatus("idle");
    setJustFinished(true);
    if (endTime === null) return;
    writeTimerRun({ status: "finished", endTime });
    void claimAlarm(endTime).then((isClaimedByThisTab) => {
      if (isClaimedByThisTab) playTimerSound(soundIdRef.current);
    });
  }, [clearIntervalRef, setEndTime]);

  const tick = useCallback(() => {
    if (!endTimeRef.current) return;
    const remaining = Math.max(0, endTimeRef.current - Date.now());
    if (remaining === 0) {
      finish();
      return;
    }
    setRemainingMs(remaining);
  }, [finish]);

  const startInterval = useCallback(() => {
    clearIntervalRef();
    intervalRef.current = window.setInterval(tick, TIMER_CONFIG.tickMs);
  }, [clearIntervalRef, tick]);

  const applyRestoredTimer = useCallback(
    (restored: RestoredTimer) => {
      setEndTime(restored.endTime);
      setRemainingMs(restored.remainingMs);
      setTotalMs(restored.totalMs);
      setStatus(restored.status);
      setJustFinished(restored.justFinished);
      if (restored.endTime === null) clearIntervalRef();
      else startInterval();
    },
    [clearIntervalRef, setEndTime, startInterval]
  );

  const setPart = useCallback(
    (part: TimePart, digits: string) => {
      const value =
        part === "hours" ? sanitizeHoursPart(digits) : sanitizeTwoDigitPart(digits);
      setJustFinished(false);
      setInput((current) => ({ ...current, [part]: value }));
    },
    [setInput]
  );

  // Settles typed values, so "90" minutes becomes 01:30:00 instead of an
  // impossible-looking 00:90:00.
  const settleInput = useCallback(
    () => setInput((current) => formatDurationParts(parseDurationParts(current))),
    [setInput]
  );

  const handlePlay = useCallback(() => {
    if (status === "running") return;

    const nextDuration =
      status === "paused" ? remainingMs : parseDurationParts(input);
    if (!nextDuration) return;

    const endTime = Date.now() + nextDuration;
    const nextTotalMs = status === "paused" ? totalMs : nextDuration;
    setEndTime(endTime);
    setRemainingMs(nextDuration);
    setTotalMs(nextTotalMs);
    setStatus("running");
    writeTimerRun({ status: "running", endTime, totalMs: nextTotalMs });
    setJustFinished(false);
    startInterval();
  }, [input, remainingMs, setEndTime, startInterval, status, totalMs]);

  const handlePause = useCallback(() => {
    if (status !== "running" || endTimeRef.current === null) return;
    const pausedRemainingMs = Math.max(0, endTimeRef.current - Date.now());
    clearIntervalRef();
    setEndTime(null);
    setRemainingMs(pausedRemainingMs);
    setStatus("paused");
    writeTimerRun({ status: "paused", remainingMs: pausedRemainingMs, totalMs });
  }, [clearIntervalRef, setEndTime, status, totalMs]);

  const handleStop = useCallback(() => {
    clearIntervalRef();
    setEndTime(null);
    setRemainingMs(0);
    setTotalMs(0);
    setStatus("idle");
    setJustFinished(false);
    writeTimerRun(null);
  }, [clearIntervalRef, setEndTime]);

  const handleToggle = useCallback(() => {
    if (status === "running") handlePause();
    else handlePlay();
  }, [handlePause, handlePlay, status]);

  const addTime = useCallback(
    (ms: number) => {
      setJustFinished(false);
      if (status === "idle") {
        setInput((current) =>
          formatDurationParts(Math.max(0, parseDurationParts(current) + ms))
        );
        return;
      }
      const extendedTotalMs = totalMs + ms;
      setTotalMs(extendedTotalMs);
      if (status === "paused") {
        const extendedRemainingMs = remainingMs + ms;
        setRemainingMs(extendedRemainingMs);
        writeTimerRun({
          status: "paused",
          remainingMs: extendedRemainingMs,
          totalMs: extendedTotalMs,
        });
        return;
      }
      if (endTimeRef.current === null) return;
      const extendedEndTime = endTimeRef.current + ms;
      setEndTime(extendedEndTime);
      setRemainingMs(extendedEndTime - Date.now());
      writeTimerRun({
        status: "running",
        endTime: extendedEndTime,
        totalMs: extendedTotalMs,
      });
    },
    [remainingMs, setEndTime, setInput, status, totalMs]
  );

  useEffect(() => {
    if (endTimeRef.current !== null) startInterval();
    return () => clearIntervalRef();
  }, [clearIntervalRef, startInterval]);

  useEffect(() => {
    let isMounted = true;
    const applyRun = (run: TimerRun | null) => {
      if (isMounted) applyRestoredTimer(restoreTimer(run, Date.now()));
    };
    readTimerRun().then(applyRun);
    const unsubscribe = subscribeTimerRun(applyRun);
    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [applyRestoredTimer]);

  useEffect(() => {
    if (!justFinished) return;
    const handle = window.setTimeout(
      () => setJustFinished(false),
      TIMER_CONFIG.finishFlashMs
    );
    return () => window.clearTimeout(handle);
  }, [justFinished]);

  const setTime = useCallback(
    (timeString: string) => {
      const parts = timeString.split(":");
      if (parts.length !== 3) return;
      const [hours, minutes, seconds] = parts;
      setJustFinished(false);
      setInput({
        hours: padTwoDigitPart(sanitizeHoursPart(hours)),
        minutes: padTwoDigitPart(sanitizeTwoDigitPart(minutes)),
        seconds: padTwoDigitPart(sanitizeTwoDigitPart(seconds)),
      });
    },
    [setInput]
  );

  // Picking a sound plays it once so it can be auditioned.
  const setSoundId = useCallback(
    (next: TimerSoundId) => {
      soundIdRef.current = next;
      setSoundIdState(next);
      playTimerSound(next);
    },
    [setSoundIdState]
  );

  const dismissFinished = useCallback(() => setJustFinished(false), []);

  const setDuration = useCallback(
    (ms: number) => {
      setJustFinished(false);
      setInput(formatDurationParts(ms));
    },
    [setInput]
  );

  const displayParts = useMemo(() => {
    if (status === "idle") return input;
    return formatDurationParts(remainingMs);
  }, [input, remainingMs, status]);

  const inputMs = useMemo(() => parseDurationParts(input), [input]);

  const state: TimerState = { input, remainingMs, totalMs, status };

  return {
    state,
    displayParts,
    justFinished,
    isInputLocked: status !== "idle",
    /** Share of the run still left, 0-100. Full while idle so the bar reads as "armed". */
    percentRemaining:
      status === "idle" || !totalMs ? 100 : (remainingMs / totalMs) * 100,
    isUrgent: status === "running" && remainingMs <= TIMER_CONFIG.urgentBelowMs,
    canStart: status === "paused" ? remainingMs > 0 : inputMs > 0,
    inputMs,
    endTime,
    setPart,
    settleInput,
    addTime,
    handlePlay,
    handlePause,
    handleStop,
    handleToggle,
    dismissFinished,
    setTime,
    setDuration,
    soundId,
    setSoundId,
  };
}
