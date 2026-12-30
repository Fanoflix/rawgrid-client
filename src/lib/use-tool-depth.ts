import { useEffect, useState } from "react";

import { subscribe } from "@/lib/command-bus";
import { RAISE_COMMAND } from "@/lib/tool-hover";
import type { ToolId } from "@/lib/tool-registry";

export type ToolDepth = "level" | "raised" | "resting";

export function useToolDepth(toolId: ToolId) {
  const [depth, setDepth] = useState<ToolDepth>("level");

  useEffect(
    () =>
      subscribe(RAISE_COMMAND, (raisedToolId) =>
        setDepth(raisedToolId === toolId ? "raised" : "resting")
      ),
    [toolId]
  );

  return depth;
}
