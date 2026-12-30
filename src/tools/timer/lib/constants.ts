export interface TimerInput {
  hours: string;
  minutes: string;
  seconds: string;
}

export interface TimerConfig {
  defaultInput: TimerInput;
  tickMs: number;
  /** How long the "time's up" flash sticks around after the timer resets itself. */
  finishFlashMs: number;
  /** Remaining time below which the countdown starts pulsing. */
  urgentBelowMs: number;
}

export const TIMER_CONFIG: TimerConfig = {
  defaultInput: { hours: "00", minutes: "05", seconds: "00" },
  tickMs: 200,
  finishFlashMs: 6000,
  urgentBelowMs: 10_000,
};

export const MINUTE_MS = 60_000;

export const TIMER_PRESETS = [
  { label: "1m", minutes: 1 },
  { label: "5m", minutes: 5 },
  { label: "10m", minutes: 10 },
  { label: "25m", minutes: 25 },
] as const;

export const TIMER_EXTENSIONS = [
  { label: "+1m", minutes: 1 },
  { label: "+5m", minutes: 5 },
] as const;

export const TIME_PARTS = ["hours", "minutes", "seconds"] as const;

export type TimePart = (typeof TIME_PARTS)[number];

export const TIME_PART_MS: Record<TimePart, number> = {
  hours: 60 * MINUTE_MS,
  minutes: MINUTE_MS,
  seconds: 1000,
};

export const LARGE_STEP = 10;
