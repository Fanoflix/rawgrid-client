import { useEffect } from "react";

import { BASE64_COPY } from "@/copy/base64";
import { subscribe } from "@/lib/command-bus";
import { useReportToolStatus } from "@/lib/tool-status";
import { useBase64 } from "@/tools/base64/lib/use-base64";

export function useBase64WithCommands() {
  const base64 = useBase64();
  const characterCount = base64.state.decoded.length;

  useReportToolStatus(
    "base64",
    characterCount > 0 ? BASE64_COPY.characterCount(characterCount) : null
  );

  useEffect(() => {
    const unsubs = [
      subscribe("base64:encode", (payload) => {
        if (payload) base64.encodeFrom(payload);
      }),
      subscribe("base64:decode", (payload) => {
        if (payload) base64.decodeFrom(payload);
      }),
    ];
    return () => unsubs.forEach((fn) => fn());
  });

  return base64;
}
