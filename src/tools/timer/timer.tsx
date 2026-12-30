import { Pause, Play, RotateCcw, Volume2 } from "lucide-react";
import { Fragment, type RefObject } from "react";

import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TIMER_COPY } from "@/copy/timer";
import { cn } from "@/lib/utils";
import {
  MINUTE_MS,
  TIME_PARTS,
  TIMER_EXTENSIONS,
  TIMER_PRESETS,
} from "@/tools/timer/lib/constants";
import {
  isTimerSoundId,
  TIMER_SOUNDS,
  type TimerSoundId,
} from "@/tools/timer/lib/sounds";
import type { TimerStatus } from "@/tools/timer/lib/use-timer";
import { useTimerWithCommands as useTimer } from "@/tools/timer/lib/use-timer-commands";
import { useTimerKeyboard } from "@/tools/timer/lib/use-timer-keyboard";
import { formatEndTime, formatTimeLeft } from "@/tools/timer/lib/utils";

const FOCUS_RING = "focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground";
const QUIET_BUTTON = cn(
  "border-border text-muted-foreground @md/timer:h-8 @md/timer:px-3 @md/timer:text-sm",
  FOCUS_RING
);

const PRIMARY_ACTIONS = {
  idle: { label: TIMER_COPY.start, hint: TIMER_COPY.startHint, Icon: Play },
  running: { label: TIMER_COPY.pause, hint: TIMER_COPY.pauseHint, Icon: Pause },
  paused: { label: TIMER_COPY.resume, hint: TIMER_COPY.resumeHint, Icon: Play },
} as const;

const soundItems = TIMER_SOUNDS.map((sound) => ({
  value: sound.id,
  label: sound.label,
}));

export function TimerTool() {
  const timer = useTimer();
  const { primaryButtonRef, ...keyboard } = useTimerKeyboard(timer);
  const { state, justFinished, isUrgent, percentRemaining } = timer;
  const isIdle = state.status === "idle";
  const isRunning = state.status === "running";

  return (
    <div
      onClick={justFinished ? timer.dismissFinished : undefined}
      onKeyDown={keyboard.handleShortcut}
      className={cn(
        "timer relative h-full w-full",
        isRunning && "bg-primary/5",
        justFinished && "animate-attention-surface"
      )}
    >
      <Progress
        value={percentRemaining}
        aria-label={TIMER_COPY.timeRemaining}
        className={cn(
          "absolute inset-x-0 top-0 h-1",
          isIdle && !justFinished && "invisible"
        )}
        indicatorClassName={cn(
          "transition-[width] duration-200 ease-linear",
          state.status === "paused" && "bg-muted-foreground",
          isUrgent && "animate-pulse",
          justFinished && "animate-blink"
        )}
      />

      <div className="timer-stack flex h-full flex-col items-center justify-center @md/timer:gap-5">
        {isIdle ? (
          <TimeFields timer={timer} keyboard={keyboard} />
        ) : (
          <TimeLeft timer={timer} />
        )}

        <div className="timer-controls flex w-full max-w-56 flex-col @md/timer:max-w-80 @md/timer:gap-2.5">
          <QuickTimes timer={timer} />
          <div className="flex gap-1">
            <PrimaryButton timer={timer} buttonRef={primaryButtonRef} />
            {!isIdle && <ResetButton onReset={keyboard.resetAndEdit} />}
            <SoundSelect soundId={timer.soundId} onSelect={timer.setSoundId} />
          </div>
        </div>
      </div>
    </div>
  );
}

interface TimerPartProps {
  timer: ReturnType<typeof useTimer>;
}

interface TimeFieldsProps extends TimerPartProps {
  keyboard: Omit<ReturnType<typeof useTimerKeyboard>, "primaryButtonRef">;
}

function TimeFields({ timer, keyboard }: TimeFieldsProps) {
  const { input } = timer.state;

  return (
    <div
      role="group"
      aria-label={TIMER_COPY.duration}
      className="flex items-start justify-center"
    >
      {TIME_PARTS.map((part, index) => (
        <Fragment key={part}>
          {index > 0 && (
            <span
              aria-hidden
              className="timer-digits font-mono leading-[1.15] text-muted-foreground/50"
            >
              :
            </span>
          )}
          <label className="flex cursor-text flex-col items-center gap-0.5">
            <input
              ref={keyboard.registerField(part)}
              value={input[part]}
              placeholder="00"
              inputMode="numeric"
              autoComplete="off"
              aria-label={TIMER_COPY[part]}
              data-long={input[part].length > 2 ? "" : undefined}
              onChange={(event) =>
                keyboard.handleFieldChange(part, event.currentTarget.value)
              }
              onKeyDown={(event) => keyboard.handleFieldKeyDown(part, event)}
              onPaste={keyboard.handlePaste}
              onBlur={keyboard.settleInput}
              onFocus={(event) => event.currentTarget.select()}
              className="timer-digits timer-field box-content bg-transparent px-[0.12em] text-center font-mono leading-[1.15] tabular-nums caret-transparent outline-none selection:bg-transparent selection:text-inherit placeholder:text-muted-foreground/50 hover:bg-foreground/6 focus:bg-foreground focus:text-background"
            />
            <span
              aria-hidden
              className="timer-caption text-10 text-muted-foreground @md/timer:text-sm"
            >
              {TIMER_COPY.units[part]}
            </span>
          </label>
        </Fragment>
      ))}
    </div>
  );
}

function TimeLeft({ timer }: TimerPartProps) {
  const { state, endTime, isUrgent } = timer;
  const isRunning = state.status === "running";

  return (
    <div className="flex flex-col items-center gap-0.5">
      <div
        role="timer"
        aria-live="off"
        className={cn(
          "timer-digits font-mono leading-[1.15] tabular-nums",
          isRunning ? "text-primary" : "text-muted-foreground",
          isUrgent && "animate-pulse"
        )}
      >
        {formatTimeLeft(state.remainingMs)}
      </div>
      <span className="timer-caption text-10 text-muted-foreground @md/timer:text-sm">
        {endTime === null
          ? TIMER_COPY.paused
          : TIMER_COPY.endsAt(formatEndTime(endTime))}
      </span>
    </div>
  );
}

function QuickTimes({ timer }: TimerPartProps) {
  if (timer.justFinished) {
    return (
      <span
        role="status"
        className="flex h-6 items-center justify-center text-sm font-bold text-primary @md/timer:h-8 @md/timer:text-base"
      >
        {TIMER_COPY.finished}
      </span>
    );
  }

  if (timer.state.status !== "idle") {
    return (
      <div
        role="group"
        aria-label={TIMER_COPY.addTime}
        className="timer-quick-times flex gap-1"
      >
        {TIMER_EXTENSIONS.map((extension) => (
          <Button
            key={extension.label}
            type="button"
            variant="ghost"
            size="xs"
            className={cn(QUIET_BUTTON, "flex-1")}
            aria-label={TIMER_COPY.addMinutes(extension.minutes)}
            onClick={() => timer.addTime(extension.minutes * MINUTE_MS)}
          >
            {extension.label}
          </Button>
        ))}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={TIMER_COPY.presets}
      className="timer-quick-times flex gap-1"
    >
      {TIMER_PRESETS.map((preset) => {
        const presetMs = preset.minutes * MINUTE_MS;
        const isSelected = timer.inputMs === presetMs;
        return (
          <Button
            key={preset.label}
            type="button"
            variant="ghost"
            size="xs"
            className={cn(
              QUIET_BUTTON,
              "min-w-0 flex-1 px-0 @md/timer:px-0",
              isSelected && "border-foreground/50 bg-foreground/8 text-foreground"
            )}
            aria-pressed={isSelected}
            aria-label={TIMER_COPY.minuteCount(preset.minutes)}
            onClick={() => timer.setDuration(presetMs)}
          >
            {preset.label}
          </Button>
        );
      })}
    </div>
  );
}

function primaryVariant(status: TimerStatus) {
  return status === "running" ? "outline" : "default";
}

interface PrimaryButtonProps extends TimerPartProps {
  buttonRef: RefObject<HTMLButtonElement | null>;
}

function PrimaryButton({ timer, buttonRef }: PrimaryButtonProps) {
  const { status } = timer.state;
  const { label, hint, Icon } = PRIMARY_ACTIONS[status];

  return (
    <Hint label={hint} side="bottom">
      <Button
        ref={buttonRef}
        type="button"
        variant={primaryVariant(status)}
        size="xs"
        disabled={!timer.canStart}
        focusableWhenDisabled
        onClick={timer.handleToggle}
        className={cn(
          "min-w-0 flex-1 focus-visible:ring-offset-1 focus-visible:ring-offset-background aria-disabled:opacity-30 @md/timer:h-10 @md/timer:text-sm",
          FOCUS_RING
        )}
      >
        <Icon className="fill-current" />
        {label}
      </Button>
    </Hint>
  );
}

function ResetButton({ onReset }: { onReset: () => void }) {
  return (
    <Hint label={TIMER_COPY.resetHint} side="bottom">
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={TIMER_COPY.reset}
        onClick={onReset}
        className={cn(
          "border-border text-muted-foreground @md/timer:size-10",
          FOCUS_RING
        )}
      >
        <RotateCcw />
      </Button>
    </Hint>
  );
}

interface SoundSelectProps {
  soundId: TimerSoundId;
  onSelect: (soundId: TimerSoundId) => void;
}

function SoundSelect({ soundId, onSelect }: SoundSelectProps) {
  return (
    <Select
      value={soundId}
      items={soundItems}
      onValueChange={(value) => {
        if (isTimerSoundId(value)) onSelect(value);
      }}
    >
      <Hint label={TIMER_COPY.alarmSoundHint(TIMER_COPY.sounds[soundId])} side="bottom">
        <SelectTrigger
          size="xs"
          aria-label={TIMER_COPY.alarmSound}
          className={cn(
            "border-border text-muted-foreground @max-[13rem]/timer:px-1.5! @max-[13rem]/timer:[&>svg:last-of-type]:hidden @md/timer:h-10! @md/timer:text-sm",
            FOCUS_RING
          )}
        >
          <Volume2 className="size-3.5" />
          <span className="@max-[13rem]/timer:sr-only">
            <SelectValue />
          </span>
        </SelectTrigger>
      </Hint>
      <SelectContent>
        {TIMER_SOUNDS.map((sound) => (
          <SelectItem key={sound.id} value={sound.id}>
            {sound.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
