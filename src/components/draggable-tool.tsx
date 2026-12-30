import type { ReactNode } from "react";
import { useDndContext, useDraggable } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";

import { ToolBaseContainer } from "@/components/tool-base-container";
import { ToolHeader } from "@/components/tool-header";
import { SHELL_COPY } from "@/copy/shell";
import { dispatch } from "@/lib/command-bus";
import { TRUE_COLOR_TOOL_IDS } from "@/lib/layout-config";
import { HOVER_COMMAND, RAISE_COMMAND } from "@/lib/tool-hover";
import type { ToolId } from "@/lib/tool-registry";
import { cn } from "@/lib/utils";

interface DraggableToolProps {
  toolId: ToolId;
  slotIndex: number;
  isEditMode: boolean;
  isFocused: boolean;
  onFocus: () => void;
  onExitFocus: () => void;
  children: ReactNode;
}

export function DraggableTool({
  toolId,
  slotIndex,
  isEditMode,
  isFocused,
  onFocus,
  onExitFocus,
  children,
}: DraggableToolProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: toolId,
    data: { slotIndex, toolId },
    disabled: isFocused,
  });
  const { active } = useDndContext();
  const isAnyToolDragging = active !== null;

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "relative flex h-full w-full flex-col",
        isDragging && "opacity-30"
      )}
      onMouseEnter={() => {
        dispatch(HOVER_COMMAND, toolId);
        dispatch(RAISE_COMMAND, toolId);
      }}
      onMouseLeave={() => dispatch(HOVER_COMMAND, "")}
      onFocusCapture={() => dispatch(RAISE_COMMAND, toolId)}
    >
      <ToolHeader
        toolId={toolId}
        isFocused={isFocused}
        isEditMode={isEditMode}
        dragListeners={isEditMode ? undefined : listeners}
        onFocus={onFocus}
        onExitFocus={onExitFocus}
      />
      <div
        className={cn(
          "min-h-0 w-full flex-1",
          !TRUE_COLOR_TOOL_IDS.includes(toolId) &&
            "group-data-[depth=resting]/tile:opacity-85",
          isEditMode && "opacity-40!",
          isAnyToolDragging && "pointer-events-none"
        )}
      >
        <ToolBaseContainer>{children}</ToolBaseContainer>
      </div>

      {isEditMode && (
        <div
          {...listeners}
          {...attributes}
          className={cn(
            "group/drag absolute inset-0 z-10 flex cursor-grab items-center justify-center transition-colors active:cursor-grabbing",
            !isAnyToolDragging && "hover:bg-primary/30"
          )}
        >
          {!isAnyToolDragging && (
            <span className="flex items-center gap-1 rounded-md bg-background px-2 py-1 text-foreground text-xs opacity-0 shadow-md transition-opacity select-none group-hover/drag:opacity-100">
              <GripVertical className="size-4" />
              {SHELL_COPY.dragToMove}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
