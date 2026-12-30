import type { DraggableSyntheticListeners } from "@dnd-kit/core";
import { Maximize2, Minimize2 } from "lucide-react";

import { Hint } from "@/components/hint";
import { Kbd } from "@/components/kbd";
import { ToolInfo } from "@/components/tool-info";
import { Button } from "@/components/ui/button";
import { COMMON_COPY } from "@/copy/common";
import { SHELL_COPY } from "@/copy/shell";
import { TOOL_REGISTRY, type ToolId } from "@/lib/tool-registry";
import { cn } from "@/lib/utils";

interface ToolHeaderProps {
  toolId: ToolId;
  isFocused: boolean;
  isEditMode: boolean;
  dragListeners: DraggableSyntheticListeners;
  onFocus: () => void;
  onExitFocus: () => void;
}

export function ToolHeader({
  toolId,
  isFocused,
  isEditMode,
  dragListeners,
  onFocus,
  onExitFocus,
}: ToolHeaderProps) {
  const { name, summary, icon: Icon } = TOOL_REGISTRY[toolId];

  if (isFocused) {
    return (
      <header className="flex h-10 shrink-0 items-center gap-2.5 border-b border-border pr-2 pl-3.5">
        <h1 className="shrink-0 text-base font-bold">{name}</h1>
        <p className="min-w-0 truncate text-xs text-muted-foreground max-sm:hidden">
          {summary}
        </p>
        <ToolInfo toolId={toolId} />
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onExitFocus}
          className="ml-auto"
        >
          <Minimize2 />
          {SHELL_COPY.exitFocus}
          <Kbd keys={[COMMON_COPY.keys.escape]} />
        </Button>
      </header>
    );
  }

  return (
    <header
      {...dragListeners}
      className={cn(
        "flex h-7 shrink-0 cursor-grab touch-none items-center gap-1 pl-2.5 text-xs text-muted-foreground select-none group-data-[depth=raised]/tile:text-foreground active:cursor-grabbing",
        isEditMode ? "pr-16" : "pr-0.5"
      )}
    >
      <Icon className="mr-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
      <h2 className="truncate font-semibold">{name}</h2>
      {!isEditMode && <ToolInfo toolId={toolId} />}
      {!isEditMode && (
        <Hint label={SHELL_COPY.focusTool} side="bottom">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onFocus}
            aria-label={SHELL_COPY.focusToolNamed(name)}
            className="ml-auto opacity-50 group-data-[depth=raised]/tile:opacity-100 hover:opacity-100 focus-visible:opacity-100"
          >
            <Maximize2 />
          </Button>
        </Hint>
      )}
    </header>
  );
}
