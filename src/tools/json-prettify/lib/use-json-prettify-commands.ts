import { useEffect } from "react";

import { JSON_PRETTIFY_COPY } from "@/copy/json-prettify";
import { subscribe } from "@/lib/command-bus";
import { useReportToolStatus } from "@/lib/tool-status";
import { useJsonPrettify } from "@/tools/json-prettify/lib/use-json-prettify";

export function useJsonPrettifyWithCommands() {
  const jsonPrettify = useJsonPrettify();
  const { output, stats } = jsonPrettify.state;

  useReportToolStatus(
    "json-prettify",
    output ? JSON_PRETTIFY_COPY.lineCount(stats.lines) : null
  );

  useEffect(() => {
    const unsubs = [
      subscribe("json-prettify:set", (payload) => {
        if (payload) jsonPrettify.setInput(payload);
      }),
      subscribe("json-prettify:minify", () => jsonPrettify.setMode("minified")),
      subscribe("json-prettify:pretty", () => jsonPrettify.setMode("pretty")),
    ];
    return () => unsubs.forEach((fn) => fn());
  });

  return jsonPrettify;
}
