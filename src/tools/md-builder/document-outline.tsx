import type { KeyboardEvent, RefObject } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { EditorView } from "@codemirror/view";
import { Search } from "lucide-react";

import { MD_BUILDER_COPY } from "@/copy/md-builder";
import { cn } from "@/lib/utils";
import type { OutlineEntry } from "@/tools/md-builder/lib/document-outline";
import { filterOutline } from "@/tools/md-builder/lib/document-outline";
import { useActiveHeading } from "@/tools/md-builder/lib/use-active-heading";
import { scrollListTo } from "@/tools/md-builder/lib/utils";

const INDENT_PER_LEVEL_PX = 12;
const BASE_INDENT_PX = 10;

interface DocumentOutlineProps {
  entries: OutlineEntry[];
  documentRef: RefObject<HTMLElement | null>;
  editorRef: RefObject<EditorView | null>;
  onPick?: () => void;
}

export function DocumentOutline({
  entries,
  documentRef,
  editorRef,
  onPick,
}: DocumentOutlineProps) {
  const listRef = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const { activeStart, jumpTo } = useActiveHeading(documentRef, editorRef, entries);
  const shown = useMemo(() => filterOutline(entries, query), [entries, query]);

  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>("[aria-current]");
    if (list && active) scrollListTo(list, active);
  }, [activeStart, query]);

  function pick(start: number) {
    jumpTo(start);
    onPick?.();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && query) {
      event.preventDefault();
      event.stopPropagation();
      setQuery("");
      return;
    }
    if (event.key === "Escape") event.currentTarget.blur();
    const firstMatch = shown.find((entry) => entry.isMatch);
    if (event.key === "Enter" && query && firstMatch) pick(firstMatch.start);
  }

  return (
    <>
      <label className="flex h-7 shrink-0 items-center gap-1.5 border-b border-border px-2 text-muted-foreground focus-within:text-foreground">
        <Search className="shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={MD_BUILDER_COPY.outline.search}
          aria-label={MD_BUILDER_COPY.outline.search}
          spellCheck={false}
          className="h-full min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
        />
      </label>
      <nav
        ref={listRef}
        aria-label={MD_BUILDER_COPY.outline.title}
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto py-1"
      >
        {shown.length === 0 && (
          <p className="px-2.5 py-1 text-xs text-muted-foreground">
            {MD_BUILDER_COPY.outline.noMatch}
          </p>
        )}
        {shown.map((entry) => {
          const isActive = entry.start === activeStart;
          return (
            <button
              key={entry.start}
              type="button"
              aria-current={isActive ? "location" : undefined}
              onClick={() => pick(entry.start)}
              style={{
                paddingLeft: BASE_INDENT_PX + entry.depth * INDENT_PER_LEVEL_PX,
              }}
              className={cn(
                "shrink-0 cursor-pointer border-l-2 border-transparent py-1 pr-2 text-left text-xs/snug wrap-anywhere text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                entry.depth === 0 && "font-medium text-foreground",
                isActive && "border-primary bg-accent/50 text-foreground",
                !entry.isMatch && "font-normal text-muted-foreground/70",
              )}
            >
              {entry.title}
            </button>
          );
        })}
      </nav>
    </>
  );
}
