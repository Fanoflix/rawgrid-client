import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";

import { CommandPalette } from "@/components/command-palette";
import { DragOverlayContent } from "@/components/drag-overlay-content";
import { DraggableTool } from "@/components/draggable-tool";
import { EditSpacesExitDialog } from "@/components/edit-spaces-exit-dialog";
import { FocusList } from "@/components/focus-list";
import { GridSlot } from "@/components/grid-slot";
import { OverflowTooltip } from "@/components/overflow-tooltip";
import { TopNavbar } from "@/components/top-navbar";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { dispatch, subscribe } from "@/lib/command-bus";
import { ghostModifier } from "@/lib/drag-ghost";
import {
  FONT_COMMANDS,
  HISTORY_COMMANDS,
  HOVER_COMMAND,
  RAISE_COMMAND,
  SAVE_COMMAND,
} from "@/lib/tool-hover";
import {
  getGridNodeId,
  GRID_TREE,
  isToolId,
  resolveGroupLayout,
  type GridGroupNode,
  type GridNode,
} from "@/lib/layout-config";
import { FONT_SCALE_COMMANDS } from "@/lib/font-scale";
import { useEditModeEscape } from "@/lib/use-edit-mode-escape";
import { useFocusList } from "@/lib/use-focus-list";
import { useFontScale } from "@/lib/use-font-scale";
import { useLayout } from "@/lib/use-layout";
import { useThemeToggle } from "@/lib/use-theme-toggle";
import { cn, hasModKey, isPageEscape, isTypingTarget } from "@/lib/utils";
import type { ToolId } from "@/lib/tool-registry";
import { TOOL_REGISTRY } from "@/lib/tool-registry";

const FONT_HOTKEY_CODES: Record<string, keyof typeof FONT_COMMANDS | undefined> = {
  Equal: "increase",
  NumpadAdd: "increase",
  Minus: "decrease",
  NumpadSubtract: "decrease",
};

export function App() {
  const layoutState = useLayout();
  const {
    toolsBySlot,
    hiddenSlots,
    panelSizes,
    focusedToolId,
    layoutVersion,
    isReady: isLayoutReady,
    canHideSlot,
    isEditMode,
    swapSlots,
    hideSlot,
    setPanelSizes,
    focusTool,
    exitFocus,
    isToolVisible,
  } = layoutState;

  const { setTheme } = useThemeToggle();
  const editModeEscape = useEditModeEscape(layoutState);
  const { increaseFontScale, decreaseFontScale, resetFontScale } =
    useFontScale();
  const [activeToolId, setActiveToolId] = useState<ToolId | null>(null);
  const { isCollapsed: isFocusListCollapsed, toggleCollapsed: toggleFocusList } =
    useFocusList();
  const gridRef = useRef<HTMLDivElement>(null);
  const hoveredToolRef = useRef<ToolId | null>(null);
  const [focusTop, setFocusTop] = useState(0);

  useEffect(() => {
    const unsubscribers = [
      subscribe("theme:dark", () => setTheme(true)),
      subscribe("theme:light", () => setTheme(false)),
      subscribe(FONT_SCALE_COMMANDS.increase, increaseFontScale),
      subscribe(FONT_SCALE_COMMANDS.decrease, decreaseFontScale),
      subscribe(FONT_SCALE_COMMANDS.reset, resetFontScale),
      subscribe("layout:reset", () => layoutState.resetLayout()),
      subscribe("layout:edit", () =>
        layoutState.setEditMode(!layoutState.isEditMode)
      ),
      subscribe("layout:focus", (toolId) => {
        if (toolId && isToolId(toolId)) focusTool(toolId);
      }),
      subscribe("layout:unfocus", () => exitFocus()),
      subscribe("layout:sidebar", toggleFocusList),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  });

  useEffect(() => {
    const measure = () => {
      if (gridRef.current) setFocusTop(gridRef.current.getBoundingClientRect().top);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, [isLayoutReady]);

  useEffect(
    () =>
      subscribe(HOVER_COMMAND, (toolId) => {
        hoveredToolRef.current = toolId && isToolId(toolId) ? toolId : null;
      }),
    []
  );

  useEffect(() => {
    function handleFontHotkey(event: KeyboardEvent) {
      if (!hasModKey(event) || !event.shiftKey) return;
      const direction = FONT_HOTKEY_CODES[event.code];
      if (!direction) return;
      event.preventDefault();
      const target = hoveredToolRef.current ?? focusedToolId;
      if (target) dispatch(FONT_COMMANDS[direction], target);
    }
    window.addEventListener("keydown", handleFontHotkey);
    return () => window.removeEventListener("keydown", handleFontHotkey);
  }, [focusedToolId]);

  useEffect(() => {
    function handleSaveHotkey(event: KeyboardEvent) {
      if (!hasModKey(event) || event.shiftKey || event.altKey) return;
      if (event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      const target = hoveredToolRef.current ?? focusedToolId;
      if (target) dispatch(SAVE_COMMAND, target);
    }
    window.addEventListener("keydown", handleSaveHotkey);
    return () => window.removeEventListener("keydown", handleSaveHotkey);
  }, [focusedToolId]);

  useEffect(() => {
    function handleHistoryHotkey(event: KeyboardEvent) {
      if (!hasModKey(event) || event.altKey || event.key.toLowerCase() !== "z") return;
      if (isTypingTarget(event.target)) return;
      const target = hoveredToolRef.current ?? focusedToolId;
      const command = event.shiftKey ? HISTORY_COMMANDS.redo : HISTORY_COMMANDS.undo;
      if (target) dispatch(command, target);
    }
    window.addEventListener("keydown", handleHistoryHotkey);
    return () => window.removeEventListener("keydown", handleHistoryHotkey);
  }, [focusedToolId]);

  useEffect(() => {
    if (focusedToolId === null) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (isPageEscape(event)) exitFocus();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [focusedToolId, exitFocus]);

  useEffect(() => {
    if (focusedToolId === null) return;
    function handleSidebarHotkey(event: KeyboardEvent) {
      if (!hasModKey(event) || event.shiftKey || event.altKey) return;
      if (event.key.toLowerCase() !== "b") return;
      event.preventDefault();
      toggleFocusList();
    }
    window.addEventListener("keydown", handleSidebarHotkey);
    return () => window.removeEventListener("keydown", handleSidebarHotkey);
  }, [focusedToolId, toggleFocusList]);

  useEffect(() => {
    if (focusedToolId !== null && isToolVisible(focusedToolId)) {
      dispatch(RAISE_COMMAND, focusedToolId);
    }
  }, [focusedToolId, isToolVisible]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  function handleDragStart(event: DragStartEvent) {
    setActiveToolId(event.active.data.current?.toolId ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveToolId(null);
    const { active, over } = event;
    if (!over) return;

    const fromSlot = active.data.current?.slotIndex as number;
    const toSlot = over.data.current?.slotIndex as number;

    if (fromSlot !== undefined && toSlot !== undefined && fromSlot !== toSlot) {
      swapSlots(fromSlot, toSlot);
    }
  }

  function renderSlot(slotIndex: number) {
    const toolId = toolsBySlot[slotIndex];

    return (
      <GridSlot
        slotIndex={slotIndex}
        toolId={toolId}
        isEditMode={isEditMode}
        canHide={canHideSlot}
        isFocused={focusedToolId === toolId}
        focusTop={focusTop}
        onHide={() => hideSlot(slotIndex)}
      >
        <DraggableTool
          toolId={toolId}
          slotIndex={slotIndex}
          isEditMode={isEditMode}
          isFocused={focusedToolId === toolId}
          onFocus={() => focusTool(toolId)}
          onExitFocus={exitFocus}
        >
          {renderToolComponent(toolId)}
        </DraggableTool>
      </GridSlot>
    );
  }

  const focusedSlot =
    focusedToolId === null ? -1 : toolsBySlot.indexOf(focusedToolId);

  function isNodeVisible(node: GridNode): boolean {
    if (node.kind === "slot") {
      return node.slot === focusedSlot || !hiddenSlots.includes(node.slot);
    }
    return node.children.some(isNodeVisible);
  }

  function handleGroupLayoutChanged(sizes: Record<string, number>) {
    if (focusedToolId === null) setPanelSizes(sizes);
  }

  // Hidden spaces aren't rendered at all; the visible siblings' sizes are
  // rescaled to fill 100% of the group. Panels keep stable ids, so the group
  // re-lays itself out as they come and go without remounting the others.
  function renderGroup(
    group: GridGroupNode,
    className: string,
    joinsStart = false,
    joinsEnd = false
  ): ReactNode {
    const visibleChildren = group.children.filter(isNodeVisible);
    const totalSize = visibleChildren.reduce((sum, child) => sum + child.size, 0);

    return (
      <ResizablePanelGroup
        id={group.id}
        direction={group.direction}
        className={className}
        style={{ overflow: "visible" }}
        defaultLayout={resolveGroupLayout(visibleChildren, panelSizes)}
        onLayoutChanged={handleGroupLayoutChanged}
      >
        {visibleChildren.map((child, index) => {
          const childId = getGridNodeId(child);
          return (
            <Fragment key={childId}>
              {index > 0 && (
                <ResizableHandle
                  variant="gap"
                  joinsStart={joinsStart}
                  joinsEnd={joinsEnd}
                />
              )}
              <ResizablePanel
                id={childId}
                defaultSize={`${(child.size / totalSize) * 100}%`}
                minSize={`${child.minSize}%`}
                className="grid-panel min-w-0"
                style={{ overflow: "visible" }}
              >
                {child.kind === "slot"
                  ? renderSlot(child.slot)
                  : renderGroup(
                      child,
                      "h-full w-full",
                      index > 0,
                      index < visibleChildren.length - 1
                    )}
              </ResizablePanel>
            </Fragment>
          );
        })}
      </ResizablePanelGroup>
    );
  }

  function renderToolComponent(toolId: ToolId) {
    const entry = TOOL_REGISTRY[toolId];
    if (!entry) return null;
    const Component = entry.component;
    return <Component />;
  }

  return (
    <DndContext
      sensors={sensors}
      // The target is whatever space is under the cursor, since the ghost
      // changes size and would otherwise overlap several spaces.
      collisionDetection={pointerWithin}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="app-shell flex h-screen w-full flex-col text-foreground">
        <TopNavbar layoutState={layoutState} />
        <OverflowTooltip />
        <div
          key={layoutVersion}
          ref={gridRef}
          data-focus-list={isFocusListCollapsed ? "collapsed" : "expanded"}
          className={cn(
            "grid-area min-h-0 flex-1 p-(--grid-gap)",
            focusedToolId !== null && "invisible"
          )}
        >
          {isLayoutReady &&
            renderGroup(GRID_TREE, "min-h-full w-full max-w-screen")}
          {focusedToolId !== null && (
            <FocusList
              top={focusTop}
              toolIds={toolsBySlot.filter((_, slot) => !hiddenSlots.includes(slot))}
              hiddenToolIds={toolsBySlot.filter((_, slot) => hiddenSlots.includes(slot))}
              focusedToolId={focusedToolId}
              isCollapsed={isFocusListCollapsed}
              onSelect={focusTool}
              onToggleCollapsed={toggleFocusList}
            />
          )}
        </div>
      </div>

      <DragOverlay
        modifiers={[ghostModifier]}
        dropAnimation={{
          duration: 50,
          easing: "cubic-bezier(0.25, 1, 0.5, 1)",
        }}
      >
        {activeToolId ? (
          <DragOverlayContent toolName={TOOL_REGISTRY[activeToolId].name} />
        ) : null}
      </DragOverlay>

      <EditSpacesExitDialog
        isOpen={editModeEscape.isExitConfirmOpen}
        onKeepEditing={editModeEscape.keepEditing}
        onDiscard={editModeEscape.discardChanges}
        onKeep={editModeEscape.keepChanges}
      />
      <CommandPalette
        focusedToolId={focusedToolId}
        isToolVisible={isToolVisible}
        onExitFocus={exitFocus}
      />
    </DndContext>
  );
}

export default App;
