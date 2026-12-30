import { useEffect, useSyncExternalStore } from "react";

import type { ToolId } from "@/lib/tool-registry";

const statusByTool = new Map<ToolId, string>();
const listeners = new Set<() => void>();

function setToolStatus(toolId: ToolId, status: string | null) {
  if ((statusByTool.get(toolId) ?? null) === status) return;
  if (status === null) statusByTool.delete(toolId);
  else statusByTool.set(toolId, status);
  listeners.forEach((listener) => listener());
}

function subscribeToStatuses(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useReportToolStatus(toolId: ToolId, status: string | null) {
  useEffect(() => setToolStatus(toolId, status), [toolId, status]);
  useEffect(() => () => setToolStatus(toolId, null), [toolId]);
}

export function useToolStatus(toolId: ToolId) {
  return useSyncExternalStore(
    subscribeToStatuses,
    () => statusByTool.get(toolId) ?? null
  );
}
