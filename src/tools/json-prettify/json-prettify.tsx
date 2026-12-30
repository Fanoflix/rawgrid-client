import type { ReactNode } from "react";
import { useRef } from "react";
import { ChevronsDownUp, ChevronsUpDown, X } from "lucide-react";

import { CopyButton } from "@/components/copy-button";
import { FontSizeButtons } from "@/components/font-size-buttons";
import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { JsonEditor, type JsonEditorHandle } from "@/components/json-editor";
import { JSON_EDITOR_COPY } from "@/copy/json-editor";
import { JSON_PRETTIFY_COPY } from "@/copy/json-prettify";
import { cn } from "@/lib/utils";
import type { IndentId } from "@/tools/json-prettify/lib/constants";
import { formatBytes } from "@/tools/json-prettify/lib/utils";
import { useJsonPrettifyWithCommands as useJsonPrettify } from "@/tools/json-prettify/lib/use-json-prettify-commands";

export function JsonPrettifyTool() {
  const {
    state,
    indentOptions,
    handleInputChange,
    handleOutputChange,
    handleIndentChange,
    setMode,
    toggleSortKeys,
    increaseFont,
    decreaseFont,
  } = useJsonPrettify();

  const indentItems = indentOptions.map((option) => ({
    value: option.id,
    label: option.label,
  }));
  const isMinified = state.mode === "minified";
  const statsLabel = state.output
    ? JSON_PRETTIFY_COPY.stats(state.stats.lines, formatBytes(state.stats.bytes))
    : "";

  return (
    <div className="flex h-full w-full flex-col gap-0 overflow-hidden">
      <div
        data-overflow-tooltip
        className="flex h-8 shrink-0 items-center gap-1 border-b border-border px-1"
      >
        <Select
          value={state.indent}
          items={indentItems}
          onValueChange={(value) =>
            handleIndentChange((value ?? "2") as IndentId)
          }
        >
          <SelectTrigger
            size="xs"
            className="border-border bg-background"
          >
            <SelectValue placeholder={JSON_PRETTIFY_COPY.indentPlaceholder} />
          </SelectTrigger>
          <SelectContent>
            {indentOptions.map((option) => (
              <SelectItem key={option.id} value={option.id}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          type="button"
          variant={isMinified ? "default" : "outline"}
          size="xs"
          onClick={() => setMode(isMinified ? "pretty" : "minified")}
          aria-pressed={isMinified}
          className="min-w-0 shrink"
        >
          <span className="truncate">{JSON_PRETTIFY_COPY.minify}</span>
        </Button>

        <Button
          type="button"
          variant={state.sortKeys ? "default" : "outline"}
          size="xs"
          onClick={toggleSortKeys}
          aria-pressed={state.sortKeys}
          className="min-w-0 shrink"
        >
          <span className="truncate">{JSON_PRETTIFY_COPY.sortKeys}</span>
        </Button>

        {state.isPending && (
          <span
            role="status"
            className="min-w-0 truncate font-mono text-10 text-muted-foreground"
          >
            {JSON_PRETTIFY_COPY.syncing}
          </span>
        )}

        <span className="ml-auto flex gap-0">
          <FontSizeButtons onIncrease={increaseFont} onDecrease={decreaseFont} />
        </span>
      </div>

      <div className="min-h-0 flex-1">
        <ResizablePanelGroup direction="horizontal" className="h-full w-full">
          <ResizablePanel defaultSize="50%" minSize="20%" className="min-w-0">
            <JsonPane
              label={JSON_PRETTIFY_COPY.input}
              value={state.input}
              onChange={handleInputChange}
              placeholder={JSON_PRETTIFY_COPY.inputPlaceholder}
              error={state.inputError}
              fontSize={state.fontSize}
              isStale={state.isPending && state.source !== "input"}
              copyLabel={JSON_PRETTIFY_COPY.copyInput}
              clearLabel={JSON_PRETTIFY_COPY.clearInput}
            />
          </ResizablePanel>

          <ResizableHandle />

          <ResizablePanel defaultSize="50%" minSize="20%" className="min-w-0">
            <JsonPane
              label={isMinified ? JSON_PRETTIFY_COPY.minified : JSON_PRETTIFY_COPY.prettified}
              info={statsLabel}
              value={state.output}
              onChange={handleOutputChange}
              placeholder={JSON_PRETTIFY_COPY.outputPlaceholder}
              error={state.outputError}
              fontSize={state.fontSize}
              isStale={state.isPending && state.source !== "output"}
              copyLabel={JSON_PRETTIFY_COPY.copyOutput}
              clearLabel={JSON_PRETTIFY_COPY.clearOutput}
              className="border-l border-border"
            />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  );
}

interface JsonPaneProps {
  label: string;
  info?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  error: string | null;
  fontSize: number;
  isStale: boolean;
  copyLabel: string;
  clearLabel: string;
  className?: string;
}

function JsonPane({
  label,
  info,
  value,
  onChange,
  placeholder,
  error,
  fontSize,
  isStale,
  copyLabel,
  clearLabel,
  className,
}: JsonPaneProps) {
  const editorRef = useRef<JsonEditorHandle>(null);

  return (
    <div className={cn("flex h-full w-full flex-col", className)}>
      <PanelHeader label={label} info={info}>
        <Hint label={JSON_EDITOR_COPY.foldAll}>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => editorRef.current?.foldAll()}
            aria-label={JSON_EDITOR_COPY.foldAllIn(label)}
          >
            <ChevronsDownUp className="size-3" />
          </Button>
        </Hint>
        <Hint label={JSON_EDITOR_COPY.unfoldAll}>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => editorRef.current?.unfoldAll()}
            aria-label={JSON_EDITOR_COPY.unfoldAllIn(label)}
          >
            <ChevronsUpDown className="size-3" />
          </Button>
        </Hint>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={() => editorRef.current?.clear()}
          aria-label={clearLabel}
        >
          <X className="size-3" />
        </Button>
      </PanelHeader>

      <div
        className={cn(
          "group relative min-h-0 flex-1",
          isStale && "opacity-60 transition-opacity"
        )}
      >
        <JsonEditor
          ref={editorRef}
          value={value}
          onChange={onChange}
          fontSize={fontSize}
          placeholder={placeholder}
          ariaLabel={label}
          isFoldable
        />
        <div className="absolute right-1 top-1 flex gap-0 opacity-0 transition-opacity group-hover:opacity-100">
          <CopyButton value={value} ariaLabel={copyLabel} />
        </div>
      </div>

      {error && (
        <p className="shrink-0 border-t border-border bg-destructive/10 px-1 py-1 font-mono text-10 text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

interface PanelHeaderProps {
  label: string;
  info?: string;
  children?: ReactNode;
}

function PanelHeader({ label, info, children }: PanelHeaderProps) {
  return (
    <div className="flex h-7 shrink-0 items-center gap-1 border-b border-border px-1">
      <span className="bg-accent/50 p-1 font-mono text-10 text-muted-foreground">
        {label}
      </span>
      {info && (
        <span className="truncate font-mono text-10 text-muted-foreground/70">
          {info}
        </span>
      )}
      <span className="ml-auto flex gap-0">{children}</span>
    </div>
  );
}
