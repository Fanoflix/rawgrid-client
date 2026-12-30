import { useEffect } from "react";

import { TIMER_COPY } from "@/copy/timer";
import { subscribe } from "@/lib/command-bus";
import { useReportToolStatus } from "@/lib/tool-status";
import { useTimer } from "@/tools/timer/lib/use-timer";
import { formatTimeLeft } from "@/tools/timer/lib/utils";

export function useTimerWithCommands() {
  const timer = useTimer();
  const isIdle = timer.state.status === "idle";
  const idleStatus = timer.justFinished ? TIMER_COPY.finished : null;

  useReportToolStatus(
    "timer",
    isIdle ? idleStatus : formatTimeLeft(timer.state.remainingMs)
  );

  useEffect(() => {
    const unsubs = [
      subscribe("timer:play", () => timer.handlePlay()),
      subscribe("timer:pause", () => timer.handlePause()),
      subscribe("timer:stop", () => timer.handleStop()),
      subscribe("timer:set", (payload) => {
        if (payload) timer.setTime(payload);
      }),
    ];
    return () => unsubs.forEach((fn) => fn());
  });

  return timer;
}
