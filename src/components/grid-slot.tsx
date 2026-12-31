import type { CSSProperties, ReactNode } from "react";
import { useDroppable } from "@dnd-kit/core";
import { EyeOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SHELL_COPY } from "@/copy/shell";
import { FOCUS_LIST_WIDTH } from "@/lib/layout-config";
import type { ToolId } from "@/lib/tool-registry";
import { useToolDepth } from "@/lib/use-tool-depth";
import { cn } from "@/lib/utils";

interface GridSlotProps {
  slotIndex: number;
  toolId: ToolId;
  isEditMode: boolean;
  canHide: boolean;
  isFocused: boolean;
  focusTop: number;
  onHide: () => void;
  children: ReactNode;
}

export function GridSlot({
  slotIndex,
  toolId,
  isEditMode,
  canHide,
  isFocused,
  focusTop,
  onHide,
  children,
}: GridSlotProps) {
  const { active, isOver, setNodeRef } = useDroppable({
    id: `slot-${slotIndex}`,
    data: { slotIndex },
  });
  const depth = useToolDepth(toolId);
  const isDropTarget =
    isOver && active?.data.current?.slotIndex !== slotIndex;

  const focusStyle: CSSProperties | undefined = isFocused
    ? {
        position: "fixed",
        top: focusTop,
        left: FOCUS_LIST_WIDTH,
        right: 0,
        bottom: 0,
      }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={focusStyle}
      data-depth={isFocused ? undefined : depth}
      data-focused={isFocused ? "" : undefined}
      className={cn(
        "group/tile relative",
        isFocused
          ? "focused-tool visible z-30 border-t border-l border-border bg-background"
          : "tool-tile h-full w-full"
      )}
    >
      {children}

      {isDropTarget && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center border-2 border-primary bg-primary/10">
          <span className="bg-background px-2 py-1 text-foreground text-xs shadow-md select-none">
            {SHELL_COPY.dropToSwitch}
          </span>
        </div>
      )}

      {isEditMode && canHide && (
        <div className="absolute top-0.5 right-0.5 z-30 flex items-center gap-1">
          <Button
            type="button"
            size="xs"
            variant="primary-outline"
            onClick={onHide}
            className="shadow-md"
          >
            <EyeOff />
            {SHELL_COPY.hideSpace}
          </Button>
        </div>
      )}
    </div>
  );
}
