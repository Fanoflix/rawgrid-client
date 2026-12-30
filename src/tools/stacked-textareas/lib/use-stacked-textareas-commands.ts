import { useEffect } from "react";

import { STACKED_TEXTAREAS_COPY } from "@/copy/stacked-textareas";
import { subscribe } from "@/lib/command-bus";
import { useReportToolStatus } from "@/lib/tool-status";
import { useStackedTextareas } from "@/tools/stacked-textareas/lib/use-stacked-textareas";

export function useStackedTextareasWithCommands() {
  const stackedTextareas = useStackedTextareas();
  const { noteCount } = stackedTextareas;

  useReportToolStatus(
    "stacked-textareas",
    noteCount > 0 ? STACKED_TEXTAREAS_COPY.noteCount(noteCount) : null
  );

  useEffect(() => {
    return subscribe("notes:add", (payload) => {
      if (payload) stackedTextareas.addNote(payload);
    });
  });

  return stackedTextareas;
}
