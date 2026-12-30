import { useEffect, useRef, useState } from "react";
import { Pencil, RotateCcw } from "lucide-react";

import { CommandPaletteTrigger } from "@/components/command-palette-trigger";
import { FocusIcon } from "@/components/focus-icon";
import { HiddenSpacesMenu } from "@/components/hidden-spaces-menu";
import { Kbd } from "@/components/kbd";
import { SettingsPopover } from "@/components/settings-popover";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button, buttonVariants } from "./ui/button";
import { BRAND_COPY } from "@/copy/brand";
import { COMMON_COPY } from "@/copy/common";
import { SHELL_COPY } from "@/copy/shell";
import { subscribe } from "@/lib/command-bus";
import { LINKS } from "@/lib/links";
import { HOVER_COMMAND } from "@/lib/tool-hover";
import { cn, hasModKey, MOD_KEY_LABEL } from "@/lib/utils";
import { TOOL_REGISTRY, type ToolId } from "@/lib/tool-registry";
import type { useLayout } from "@/lib/use-layout";

interface TopNavbarProps {
  layoutState: ReturnType<typeof useLayout>;
}

interface ToolHint {
  toolId: ToolId;
  isLeaving: boolean;
}

const HINT_EXIT_MS = 200;
const FOCUS_HOTKEY_KEYS = [MOD_KEY_LABEL, COMMON_COPY.keys.shift, "F"];

function isFocusHotkey(event: KeyboardEvent) {
  return hasModKey(event) && event.shiftKey && event.key.toLowerCase() === "f";
}

export function TopNavbar({ layoutState }: TopNavbarProps) {
  const {
    isEditMode,
    setEditMode,
    toolsBySlot,
    hiddenSlots,
    showSlot,
    resetLayout,
    focusedToolId,
    focusTool,
    exitFocus,
  } = layoutState;

  const [hint, setHint] = useState<ToolHint | null>(null);
  const hintExitTimerRef = useRef<number | null>(null);
  const lastHoveredRef = useRef<ToolId | null>(null);

  useEffect(() => {
    const unsubscribe = subscribe(HOVER_COMMAND, (toolId) => {
      if (hintExitTimerRef.current) {
        window.clearTimeout(hintExitTimerRef.current);
        hintExitTimerRef.current = null;
      }
      if (toolId) {
        lastHoveredRef.current = toolId as ToolId;
        setHint({ toolId: toolId as ToolId, isLeaving: false });
        return;
      }
      setHint((current) => (current ? { ...current, isLeaving: true } : null));
      hintExitTimerRef.current = window.setTimeout(() => {
        hintExitTimerRef.current = null;
        setHint((current) => (current?.isLeaving ? null : current));
      }, HINT_EXIT_MS);
    });
    return () => {
      unsubscribe();
      if (hintExitTimerRef.current) {
        window.clearTimeout(hintExitTimerRef.current);
      }
    };
  }, []);

  const isFocused = focusedToolId !== null;

  function toggleFocusMode() {
    if (isFocused) {
      exitFocus();
      return;
    }
    const firstVisible = toolsBySlot.find(
      (_, slot) => !hiddenSlots.includes(slot)
    );
    const target = lastHoveredRef.current ?? firstVisible;
    if (target) focusTool(target);
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!isFocusHotkey(event)) return;
      event.preventDefault();
      toggleFocusMode();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  const hoveredTool = hint ? TOOL_REGISTRY[hint.toolId] : null;

  return (
    <nav
      className={cn(
        "grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-1.5 transition-colors",
        isEditMode && "bg-primary/50"
      )}
    >
      <p className="flex min-w-0 items-center overflow-hidden flex-nowrap text-nowrap gap-0.75 text-xs">
        {SHELL_COPY.tagline}{" "}
        <a
          href={LINKS.author}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary tracking-[0.05rem]"
        >
          {BRAND_COPY.authorSite}
        </a>
        <Button
          size="xs"
          variant="outline"
          nativeButton={false}
          className="ml-1.5"
          render={
            <a
              href={LINKS.repository}
              target="_blank"
              rel="noopener noreferrer"
            />
          }
        >
          {BRAND_COPY.starAndContribute}
          <img
            src="github.svg"
            alt={BRAND_COPY.gitHub}
            className="size-3 invert dark:invert-0"
          />
        </Button>
        {hint && hoveredTool && (
          <span
            key={hint.toolId}
            aria-live="polite"
            className={cn(
              "flex min-w-0 items-center gap-1.5 pl-1 pr-2.5 rounded-[7px]",
              hint.isLeaving ? "animate-hint-out" : "animate-hint-in hint-flash"
            )}
          >
            <span className="text-muted-foreground/40">/</span>
            <span className="truncate">{hoveredTool.name}</span>
            <span className="truncate text-muted-foreground">
              {hoveredTool.summary}
            </span>
          </span>
        )}
      </p>

      <CommandPaletteTrigger />

      <div className="h-9 flex shrink-0 items-center justify-end gap-1">
        {isEditMode && (
          <>
            <HiddenSpacesMenu
              toolsBySlot={toolsBySlot}
              hiddenSlots={hiddenSlots}
              onShow={showSlot}
            />
            <Button size="xs" variant="outline" onClick={resetLayout}>
              <RotateCcw />
              {COMMON_COPY.reset}
            </Button>
          </>
        )}

        <Tooltip>
          <TooltipTrigger
            type="button"
            delay={300}
            className={cn(
              buttonVariants({
                variant: isFocused ? "default" : "outline",
                size: "xs",
              })
            )}
            onClick={toggleFocusMode}
            aria-pressed={isFocused}
          >
            <FocusIcon isOff={isFocused} className="size-3" />
            {SHELL_COPY.focusMode}
            <Kbd keys={FOCUS_HOTKEY_KEYS} />
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {isFocused ? SHELL_COPY.exitFocusHint : SHELL_COPY.enterFocusHint}
          </TooltipContent>
        </Tooltip>

        <Button
          size="xs"
          variant={isEditMode ? "default" : "outline"}
          onClick={() => setEditMode(!isEditMode)}
        >
          <Pencil />
          {isEditMode ? SHELL_COPY.finishEditing : SHELL_COPY.editSpaces}
        </Button>

        <ThemeToggle />
        <SettingsPopover />
      </div>
    </nav>
  );
}
