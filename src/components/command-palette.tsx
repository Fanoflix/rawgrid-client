import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";

import { Kbd } from "@/components/kbd";
import {
  COMMAND_COPY,
  COMMAND_GROUPS,
  COMMAND_PALETTE_COPY,
  type CommandCopy,
  type CommandId,
} from "@/copy/command-palette";
import { COMMON_COPY } from "@/copy/common";
import { MD_BUILDER_COPY } from "@/copy/md-builder";
import { TOOL_COPY } from "@/copy/tools";
import { cn } from "@/lib/utils";
import { dispatch, subscribe } from "@/lib/command-bus";
import { rankCommands } from "@/lib/command-search";
import { FONT_SCALE_COMMANDS } from "@/lib/font-scale";
import { SETTINGS_COMMANDS, SETTINGS_SOURCES } from "@/lib/use-settings-popover";
import type { ToolId } from "@/lib/tool-registry";
import { ALL_TOOL_IDS } from "@/lib/tool-registry";
import {
  DOCUMENT_THEME_COMMAND,
  DOCUMENT_THEMES,
} from "@/tools/md-builder/lib/document-appearance";

export const OPEN_COMMAND_PALETTE = "palette:open";

interface CommandAction {
  id: CommandId;
  command: string;
  payload?: string;
}

interface Command extends CommandCopy {
  id: string;
  command: string;
  payload?: string;
}

const COMMAND_ACTIONS: CommandAction[] = [
  { id: "timer-play", command: "timer:play" },
  { id: "timer-pause", command: "timer:pause" },
  { id: "timer-stop", command: "timer:stop" },
  { id: "timer-set", command: "timer:set" },
  { id: "jwt-decode", command: "jwt:set" },
  { id: "timestamp-convert", command: "timestamp:set" },
  { id: "color-set", command: "color:set" },
  { id: "youtube-load", command: "youtube:set" },
  { id: "notes-add", command: "notes:add" },
  { id: "json-load", command: "json:set" },
  { id: "base64-encode", command: "base64:encode" },
  { id: "base64-decode", command: "base64:decode" },
  { id: "json-prettify-set", command: "json-prettify:set" },
  { id: "json-prettify-minify", command: "json-prettify:minify" },
  { id: "json-prettify-pretty", command: "json-prettify:pretty" },
  { id: "differ-set-original", command: "differ:set-original" },
  { id: "differ-set-changed", command: "differ:set-changed" },
  { id: "differ-swap", command: "differ:swap" },
  { id: "differ-clear", command: "differ:clear" },
  { id: "differ-next", command: "differ:next" },
  { id: "differ-previous", command: "differ:previous" },
  { id: "differ-json", command: "differ:json" },
  { id: "differ-whitespace", command: "differ:whitespace" },
  { id: "differ-collapse", command: "differ:collapse" },
  { id: "md-builder-open", command: "md-builder:open" },
  { id: "md-builder-upload", command: "md-builder:upload" },
  { id: "md-builder-save", command: "md-builder:save" },
  { id: "md-builder-undo", command: "md-builder:undo" },
  { id: "md-builder-redo", command: "md-builder:redo" },
  { id: "md-builder-outline", command: "md-builder:outline" },
  { id: "md-builder-find", command: "md-builder:find" },
  { id: "md-builder-last-diff", command: "md-builder:last-diff" },
  { id: "md-builder-refresh", command: "md-builder:refresh" },
  { id: "md-builder-paste", command: "md-builder:paste" },
  { id: "md-builder-copy", command: "md-builder:copy" },
  { id: "theme-dark", command: "theme:dark" },
  { id: "theme-light", command: "theme:light" },
  { id: "settings-open", command: SETTINGS_COMMANDS.open, payload: SETTINGS_SOURCES.palette },
  { id: "font-scale-increase", command: FONT_SCALE_COMMANDS.increase },
  { id: "font-scale-decrease", command: FONT_SCALE_COMMANDS.decrease },
  { id: "font-scale-reset", command: FONT_SCALE_COMMANDS.reset },
  { id: "layout-reset", command: "layout:reset" },
  { id: "layout-edit", command: "layout:edit" },
  { id: "layout-sidebar", command: "layout:sidebar" },
];

const EXIT_FOCUS_ACTION: CommandAction = { id: "layout-unfocus", command: "layout:unfocus" };

const FOCUS_COMMANDS = ALL_TOOL_IDS.map(
  (toolId): Command => ({
    id: `focus-${toolId}`,
    label: TOOL_COPY[toolId].name,
    group: COMMAND_GROUPS.focus,
    command: "layout:focus",
    payload: toolId,
  })
);

const DOCUMENT_THEME_COMMANDS = DOCUMENT_THEMES.map(
  (theme): Command => ({
    id: `md-builder-theme-${theme}`,
    label: MD_BUILDER_COPY.appearance.command(MD_BUILDER_COPY.appearance.themes[theme]),
    group: COMMAND_GROUPS.mdBuilder,
    command: DOCUMENT_THEME_COMMAND,
    payload: theme,
  })
);

function withCopy(action: CommandAction): Command {
  return { ...action, ...COMMAND_COPY[action.id] };
}

const COMMANDS: Command[] = [
  ...COMMAND_ACTIONS.map(withCopy),
  ...DOCUMENT_THEME_COMMANDS,
  ...FOCUS_COMMANDS,
  withCopy(EXIT_FOCUS_ACTION),
];

const TOOL_BY_COMMAND_PREFIX: Record<string, ToolId> = {
  timer: "timer",
  jwt: "jwt-decoder",
  timestamp: "unix-timestamp",
  color: "color-picker",
  youtube: "youtube-player",
  notes: "stacked-textareas",
  json: "json-search",
  base64: "base64",
  "json-prettify": "json-prettify",
  "md-builder": "md-builder",
  differ: "differ",
};

function toolForCommand(command: string): ToolId | null {
  const prefix = command.split(":")[0];
  return TOOL_BY_COMMAND_PREFIX[prefix] ?? null;
}

interface CommandPaletteProps {
  focusedToolId: ToolId | null;
  isToolVisible: (toolId: ToolId) => boolean;
  onExitFocus: () => void;
}

export function CommandPalette({
  focusedToolId,
  isToolVisible,
  onExitFocus,
}: CommandPaletteProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeCommand, setActiveCommand] = useState<Command | null>(null);
  const [paramValue, setParamValue] = useState("");

  const inputRef = useRef<HTMLInputElement>(null);
  const paramRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = rankCommands(COMMANDS, query);

  function open() {
    setIsOpen(true);
    setQuery("");
    setSelectedIndex(0);
    setActiveCommand(null);
    setParamValue("");
  }

  function reopen() {
    setIsOpen(true);
    setActiveCommand(null);
  }

  function close() {
    setIsOpen(false);
    setActiveCommand(null);
  }

  function executeCommand(cmd: Command, param?: string) {
    const targetTool = toolForCommand(cmd.command);
    if (
      focusedToolId !== null &&
      targetTool !== null &&
      targetTool !== focusedToolId &&
      isToolVisible(targetTool)
    ) {
      onExitFocus();
    }
    dispatch(cmd.command, cmd.payload ?? param);
    close();
  }

  function selectCommand(cmd: Command) {
    if (cmd.param) {
      setActiveCommand(cmd);
      setParamValue("");
    } else {
      executeCommand(cmd);
    }
  }

  useEffect(() => subscribe(OPEN_COMMAND_PALETTE, open));
  useEffect(() => subscribe(SETTINGS_COMMANDS.returnToPalette, reopen));

  // Cmd+K / Ctrl+K global listener
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key === "k") {
        event.preventDefault();
        if (isOpen) {
          close();
        } else {
          open();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Focus input when opened or switching modes
  useEffect(() => {
    if (!isOpen) return;
    if (activeCommand) {
      paramRef.current?.focus();
    } else {
      inputRef.current?.focus();
    }
  }, [isOpen, activeCommand]);

  // Scroll selected item into view
  useEffect(() => {
    if (!listRef.current) return;
    const items = listRef.current.querySelectorAll("[data-command-item]");
    items[selectedIndex]?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  function handleSearchKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter" && filtered[selectedIndex]) {
      event.preventDefault();
      selectCommand(filtered[selectedIndex]);
    } else if (event.key === "Escape") {
      close();
    }
  }

  function handleParamKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Enter" && activeCommand) {
      event.preventDefault();
      executeCommand(activeCommand, paramValue);
    } else if (event.key === "Escape") {
      if (activeCommand) {
        setActiveCommand(null);
      } else {
        close();
      }
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]">
      {/* backdrop */}
      <div className="absolute inset-0 bg-background/85" onClick={close} />

      {/* palette */}
      <div className="relative z-10 w-full max-w-md border bg-background shadow-2xl">
        {activeCommand ? (
          /* param input mode */
          <div className="flex flex-col">
            <div className="flex items-center gap-2 border-b px-3 py-2">
              <span className="shrink-0 text-xs text-muted-foreground">
                {activeCommand.group} &rsaquo; {activeCommand.label}
              </span>
            </div>
            <div className="flex items-center gap-2 px-3 py-2">
              <input
                ref={paramRef}
                value={paramValue}
                onChange={(e) => setParamValue(e.target.value)}
                onKeyDown={handleParamKeyDown}
                placeholder={activeCommand.param}
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
              />
            </div>
          </div>
        ) : (
          /* search mode */
          <div className="flex flex-col">
            <div className="flex items-center gap-2 border-b px-3 py-2">
              <Search className="shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => { setQuery(e.target.value); setSelectedIndex(0); }}
                onKeyDown={handleSearchKeyDown}
                placeholder={COMMAND_PALETTE_COPY.searchPlaceholder}
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
              />
              <Kbd keys={[COMMON_COPY.keys.escape]} />
            </div>

            <div ref={listRef} className="max-h-64 overflow-y-auto py-1">
              {filtered.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                  {COMMAND_PALETTE_COPY.noResults}
                </p>
              ) : (
                filtered.map((cmd, index) => (
                  <button
                    key={cmd.id}
                    data-command-item
                    onClick={() => selectCommand(cmd)}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={cn(
                      "flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm",
                      index === selectedIndex
                        ? "bg-accent text-accent-foreground"
                        : "text-foreground"
                    )}
                  >
                    <span className="shrink-0 text-xs text-muted-foreground w-20">
                      {cmd.group}
                    </span>
                    <span>{cmd.label}</span>
                    {cmd.param && (
                      <span className="ml-auto text-xs text-muted-foreground/50">
                        {cmd.param}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
