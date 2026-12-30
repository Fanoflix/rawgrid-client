import { TIMER_COPY } from "@/copy/timer";
import { playButtonPress } from "@/tools/timer/lib/sounds/button-press";
import { playClickySwitch } from "@/tools/timer/lib/sounds/clicky-switch";
import { playKeyboardThock } from "@/tools/timer/lib/sounds/keyboard-thock";
import { playWindUpClacker } from "@/tools/timer/lib/sounds/wind-up-clacker";

// Every alarm the timer can pick from. Add a file in ./sounds and list it here.
export const TIMER_SOUNDS = [
  { id: "wind-up-clacker", label: TIMER_COPY.sounds["wind-up-clacker"], play: playWindUpClacker },
  { id: "keyboard-thock", label: TIMER_COPY.sounds["keyboard-thock"], play: playKeyboardThock },
  { id: "clicky-switch", label: TIMER_COPY.sounds["clicky-switch"], play: playClickySwitch },
  { id: "button-press", label: TIMER_COPY.sounds["button-press"], play: playButtonPress },
] as const;

export type TimerSoundId = (typeof TIMER_SOUNDS)[number]["id"];

export const DEFAULT_TIMER_SOUND: TimerSoundId = "wind-up-clacker";

export function isTimerSoundId(value: unknown): value is TimerSoundId {
  return TIMER_SOUNDS.some((sound) => sound.id === value);
}
