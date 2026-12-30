import { useEffect } from "react";

import { subscribe } from "@/lib/command-bus";
import { useReportToolStatus } from "@/lib/tool-status";
import { useUnixTimestamp } from "@/tools/unix-timestamp/lib/use-unix-timestamp";

export function useUnixTimestampWithCommands() {
  const unixTimestamp = useUnixTimestamp();

  useReportToolStatus(
    "unix-timestamp",
    unixTimestamp.output.prettyTime || null
  );

  useEffect(() => {
    return subscribe("timestamp:set", (payload) => {
      if (payload) unixTimestamp.setTimestampInput(payload);
    });
  });

  return unixTimestamp;
}
