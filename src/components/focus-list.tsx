import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { Hint } from "@/components/hint";
import { Kbd } from "@/components/kbd";
import { Button } from "@/components/ui/button";
import { SHELL_COPY } from "@/copy/shell";
import { FOCUS_LIST_WIDTH } from "@/lib/layout-config";
import { TOOL_REGISTRY, type ToolId } from "@/lib/tool-registry";
import { useToolStatus } from "@/lib/tool-status";
import { cn, MOD_KEY_LABEL } from "@/lib/utils";

const COLLAPSE_HOTKEY_KEYS = [MOD_KEY_LABEL, "B"];

interface FocusListProps {
  top: number;
  toolIds: ToolId[];
  hiddenToolIds: ToolId[];
  focusedToolId: ToolId;
  isCollapsed: boolean;
  onSelect: (toolId: ToolId) => void;
  onToggleCollapsed: () => void;
}

export function FocusList({
  top,
  toolIds,
  hiddenToolIds,
  focusedToolId,
  isCollapsed,
  onSelect,
  onToggleCollapsed,
}: FocusListProps) {
  return (
    <div
      style={{ top, width: FOCUS_LIST_WIDTH }}
      className="visible fixed bottom-0 left-0 z-30 flex flex-col pt-px"
    >
      <FocusListHeader isCollapsed={isCollapsed} onToggle={onToggleCollapsed} />
      <div
        role="tablist"
        aria-orientation="vertical"
        aria-label={SHELL_COPY.focusList}
        className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto pb-2 [scrollbar-width:none]"
      >
        {toolIds.map((toolId) => (
          <FocusListItem
            key={toolId}
            toolId={toolId}
            isActive={toolId === focusedToolId}
            isCollapsed={isCollapsed}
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
            isCollapsed={isCollapsed}
            isHidden
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
}

interface FocusListHeaderProps {
  isCollapsed: boolean;
  onToggle: () => void;
}

function FocusListHeader({ isCollapsed, onToggle }: FocusListHeaderProps) {
  const label = isCollapsed
    ? SHELL_COPY.expandFocusList
    : SHELL_COPY.collapseFocusList;
  const ToggleIcon = isCollapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <div
      className={cn(
        "flex h-10 shrink-0 items-center border-b border-border max-sm:hidden",
        isCollapsed ? "pl-1.75" : "justify-between pr-2 pl-3"
      )}
    >
      {!isCollapsed && (
        <span className="text-xs text-muted-foreground">
          {SHELL_COPY.focusList}
        </span>
      )}
      <Hint
        side="right"
        label={<FocusListToggleHint label={label} />}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          onClick={onToggle}
        >
          <ToggleIcon />
        </Button>
      </Hint>
    </div>
  );
}

function FocusListToggleHint({ label }: { label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      {label}
      <Kbd keys={COLLAPSE_HOTKEY_KEYS} />
    </span>
  );
}

interface FocusListItemProps {
  toolId: ToolId;
  isActive: boolean;
  isCollapsed: boolean;
  isHidden?: boolean;
  onSelect: (toolId: ToolId) => void;
}

function FocusListItem({
  toolId,
  isActive,
  isCollapsed,
  isHidden = false,
  onSelect,
}: FocusListItemProps) {
  const status = useToolStatus(toolId);
  const { name, icon: Icon } = TOOL_REGISTRY[toolId];
  const detail = status ?? (isHidden ? SHELL_COPY.hidden : null);

  return (
    <Hint
      side="right"
      label={isCollapsed ? SHELL_COPY.focusListHint(name, detail) : null}
    >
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
        {!isCollapsed && (
          <span className="truncate max-sm:sr-only">{name}</span>
        )}
        {!isCollapsed && detail && (
          <span className="ml-auto max-w-1/2 shrink-0 truncate font-mono text-10 tabular-nums opacity-80 max-sm:hidden">
            {detail}
          </span>
        )}
      </button>
    </Hint>
  );
}
