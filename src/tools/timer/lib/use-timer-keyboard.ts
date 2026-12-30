import {
  useCallback,
  useLayoutEffect,
  useRef,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import { flushSync } from "react-dom";

import { hasModKey } from "@/lib/utils";
import {
  LARGE_STEP,
  MINUTE_MS,
  TIME_PART_MS,
  TIME_PARTS,
  type TimePart,
} from "@/tools/timer/lib/constants";
import type { useTimer } from "@/tools/timer/lib/use-timer";
import { parseClockText } from "@/tools/timer/lib/utils";

const ADD_MINUTE_KEYS = ["+", "="];
const RESET_KEY = "r";
const START_KEYS = ["Enter", " "];
const FULL_PART_LENGTH = 2;

export function useTimerKeyboard(timer: ReturnType<typeof useTimer>) {
  const fieldsRef = useRef<Partial<Record<TimePart, HTMLInputElement | null>>>({});
  const primaryButtonRef = useRef<HTMLButtonElement>(null);
  const { state, setPart, settleInput, addTime, setDuration } = timer;
  const { input, status } = state;

  useLayoutEffect(() => {
    const focusedPart = TIME_PARTS.find(
      (part) => fieldsRef.current[part] === document.activeElement
    );
    if (focusedPart && input[focusedPart].length >= FULL_PART_LENGTH) {
      fieldsRef.current[focusedPart]?.select();
    }
  }, [input]);

  const registerField = useCallback(
    (part: TimePart) => (element: HTMLInputElement | null) => {
      fieldsRef.current[part] = element;
    },
    []
  );

  function focusNeighbour(part: TimePart, offset: 1 | -1) {
    const neighbour = TIME_PARTS[TIME_PARTS.indexOf(part) + offset];
    if (neighbour) fieldsRef.current[neighbour]?.focus();
  }

  function handleFieldChange(part: TimePart, value: string) {
    const digits = value.replace(/\D/g, "");
    setPart(part, digits);
    if (digits.length >= FULL_PART_LENGTH) focusNeighbour(part, 1);
  }

  function handleFieldKeyDown(part: TimePart, event: KeyboardEvent<HTMLInputElement>) {
    if (hasModKey(event.nativeEvent) || event.altKey) return;
    if (START_KEYS.includes(event.key)) {
      event.preventDefault();
      primaryButtonRef.current?.focus();
      timer.handlePlay();
      return;
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const direction = event.key === "ArrowUp" ? 1 : -1;
      const stepCount = event.shiftKey ? LARGE_STEP : 1;
      addTime(direction * stepCount * TIME_PART_MS[part]);
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusNeighbour(part, -1);
      return;
    }
    if (event.key === "ArrowRight" || event.key === ":") {
      event.preventDefault();
      focusNeighbour(part, 1);
      return;
    }
    if (event.key === "Backspace" && !event.currentTarget.value) {
      event.preventDefault();
      focusNeighbour(part, -1);
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const pastedMs = parseClockText(event.clipboardData.getData("text"));
    if (pastedMs === null) return;
    event.preventDefault();
    setDuration(pastedMs);
  }

  function resetAndEdit() {
    flushSync(timer.handleStop);
    fieldsRef.current.minutes?.focus();
  }

  function handleShortcut(event: KeyboardEvent<HTMLElement>) {
    if (event.defaultPrevented || hasModKey(event.nativeEvent) || event.altKey) return;
    if (!event.currentTarget.contains(event.target as Node)) return;
    if (ADD_MINUTE_KEYS.includes(event.key)) {
      event.preventDefault();
      addTime(MINUTE_MS);
      return;
    }
    if (event.key.toLowerCase() === RESET_KEY && status !== "idle") {
      event.preventDefault();
      resetAndEdit();
    }
  }

  return {
    primaryButtonRef,
    registerField,
    settleInput,
    handleFieldChange,
    handleFieldKeyDown,
    handlePaste,
    handleShortcut,
    resetAndEdit,
  };
}
