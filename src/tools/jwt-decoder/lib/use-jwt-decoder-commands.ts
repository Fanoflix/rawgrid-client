import { useEffect } from "react";

import { subscribe } from "@/lib/command-bus";
import { useReportToolStatus } from "@/lib/tool-status";
import { useJwtDecoder } from "@/tools/jwt-decoder/lib/use-jwt-decoder";
import { readJwtAlgorithm } from "@/tools/jwt-decoder/lib/utils";

export function useJwtDecoderWithCommands() {
  const jwtDecoder = useJwtDecoder();

  useReportToolStatus(
    "jwt-decoder",
    readJwtAlgorithm(jwtDecoder.state.token)
  );

  useEffect(() => {
    return subscribe("jwt:set", (payload) => {
      if (payload) jwtDecoder.setToken(payload);
    });
  });

  return jwtDecoder;
}
