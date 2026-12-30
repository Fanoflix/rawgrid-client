import { SHELL_COPY } from "@/copy/shell";
import { FOCUS_LIST_WIDTH } from "@/lib/layout-config";
import { TOOL_REGISTRY, type ToolId } from "@/lib/tool-registry";
import { useToolStatus } from "@/lib/tool-status";
import { cn } from "@/lib/utils";

interface FocusListProps {
  top: number;
  toolIds: ToolId[];
  hiddenToolIds: ToolId[];
  focusedToolId: ToolId;
  onSelect: (toolId: ToolId) => void;
}

export function FocusList({
  top,
  toolIds,
  hiddenToolIds,
  focusedToolId,
  onSelect,
}: FocusListProps) {
  return (
    <div
      role="tablist"
      aria-orientation="vertical"
      aria-label={SHELL_COPY.focusList}
      style={{ top, width: FOCUS_LIST_WIDTH }}
      className="visible fixed bottom-0 left-0 z-30 flex flex-col overflow-x-hidden overflow-y-auto pt-0.5 pb-2 [scrollbar-width:none]"
    >
      {toolIds.map((toolId) => (
        <FocusListItem
          key={toolId}
          toolId={toolId}
          isActive={toolId === focusedToolId}
          onSelect={onSelect}
        />
      ))}
      {hiddenToolIds.length > 0 && (
        <span className="mx-3 my-1.5 h-px shrink-0 bg-border" />
      )}
      {hiddenToolIds.map((toolId) => (
        <FocusListItem
          key={toolId}
          toolId={toolId}
          isActive={toolId === focusedToolId}
          isHidden
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

interface FocusListItemProps {
  toolId: ToolId;
  isActive: boolean;
  isHidden?: boolean;
  onSelect: (toolId: ToolId) => void;
}

function FocusListItem({
  toolId,
  isActive,
  isHidden = false,
  onSelect,
}: FocusListItemProps) {
  const status = useToolStatus(toolId);
  const { name, icon: Icon } = TOOL_REGISTRY[toolId];
  const detail = status ?? (isHidden ? SHELL_COPY.hidden : null);

  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      aria-label={name}
      onClick={() => onSelect(toolId)}
      className={cn(
        "flex h-8 shrink-0 cursor-pointer items-center gap-2 px-3 text-13 outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset",
        isActive
          ? "bg-foreground font-semibold text-background"
          : "text-muted-foreground hover:bg-foreground/8 hover:text-foreground",
        isHidden && !isActive && "opacity-50 hover:opacity-100"
      )}
    >
      <Icon className="size-3.5 shrink-0" strokeWidth={1.75} />
      <span className="truncate max-sm:sr-only">{name}</span>
      {detail && (
        <span className="ml-auto max-w-1/2 shrink-0 truncate font-mono text-10 tabular-nums opacity-80 max-sm:hidden">
          {detail}
        </span>
      )}
    </button>
  );
}
