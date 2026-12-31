import { useEffect } from "react";

import { subscribe } from "@/lib/command-bus";
import { HISTORY_COMMANDS, SAVE_COMMAND } from "@/lib/tool-hover";
import { hasModKey, isTypingTarget } from "@/lib/utils";
import { FIND_SHORTCUT, MD_BUILDER_COMMANDS } from "@/tools/md-builder/lib/constants";
import { useMdBuilder } from "@/tools/md-builder/lib/use-md-builder";

const DIALOGS = "[role=dialog], [role=alertdialog]";

function isKeyForTool(event: KeyboardEvent, tool: HTMLElement | null) {
  if (!tool || !(event.target instanceof Element)) return false;
  if (tool.contains(event.target)) return true;
  if (event.target.closest(DIALOGS)) return false;
  return tool.matches(":hover") || tool.closest("[data-focused]") !== null;
}

export function useMdBuilderWithCommands() {
  const mdBuilder = useMdBuilder();

  useEffect(() => {
    const { state, toolRef } = mdBuilder;
    const { find, hasDocument, view } = state;
    if (!hasDocument || view === "paste") return;

    function handleFindKeys(event: KeyboardEvent) {
      if (!isKeyForTool(event, toolRef.current)) return;
      if (event.key === "Escape" && find.isOpen && !isTypingTarget(event.target)) {
        event.preventDefault();
        find.close();
        return;
      }
      if (!hasModKey(event) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === FIND_SHORTCUT.key && !event.shiftKey) {
        event.preventDefault();
        find.open();
      }
      if (key === FIND_SHORTCUT.nextKey) {
        event.preventDefault();
        if (event.shiftKey) find.previous();
        else find.next();
      }
    }

    window.addEventListener("keydown", handleFindKeys, true);
    return () => window.removeEventListener("keydown", handleFindKeys, true);
  });

  useEffect(() => {
    const unsubs = [
      subscribe(MD_BUILDER_COMMANDS.open, () => mdBuilder.openFile()),
      subscribe(MD_BUILDER_COMMANDS.upload, () => mdBuilder.uploadFile()),
      subscribe(MD_BUILDER_COMMANDS.save, () => void mdBuilder.save()),
      subscribe(SAVE_COMMAND, (toolId) => {
        if (toolId === "md-builder") void mdBuilder.save();
      }),
      subscribe(HISTORY_COMMANDS.undo, (toolId) => {
        if (toolId === "md-builder") mdBuilder.undoTextEdit();
      }),
      subscribe(HISTORY_COMMANDS.redo, (toolId) => {
        if (toolId === "md-builder") mdBuilder.redoTextEdit();
      }),
      subscribe(MD_BUILDER_COMMANDS.undo, () => mdBuilder.undoTextEdit()),
      subscribe(MD_BUILDER_COMMANDS.redo, () => mdBuilder.redoTextEdit()),
      subscribe(MD_BUILDER_COMMANDS.outline, () => mdBuilder.toggleOutline()),
      subscribe(MD_BUILDER_COMMANDS.find, () => mdBuilder.state.find.open()),
      subscribe(MD_BUILDER_COMMANDS.refresh, () => mdBuilder.refresh()),
      subscribe(MD_BUILDER_COMMANDS.paste, () => mdBuilder.showPasteView()),
      subscribe(MD_BUILDER_COMMANDS.copy, () => void mdBuilder.copyMarkdown()),
      subscribe(MD_BUILDER_COMMANDS.lastDiff, () => mdBuilder.toggleLastDiff()),
    ];
    return () => unsubs.forEach((unsubscribe) => unsubscribe());
  });

  return mdBuilder;
}
