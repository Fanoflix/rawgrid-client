import type { KeyboardEvent } from "react";
import { useEffect, useRef } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";

import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import { COMMON_COPY } from "@/copy/common";
import { MD_BUILDER_COPY } from "@/copy/md-builder";
import { cn } from "@/lib/utils";
import type { DocumentFind } from "@/tools/md-builder/lib/use-document-find";

const COPY = MD_BUILDER_COPY.find;

interface FindBarProps {
  find: DocumentFind;
}

export function FindBar({ find }: FindBarProps) {
  const fieldRef = useRef<HTMLInputElement>(null);
  const { openTick, query, matches, current } = find;
  const hasMatches = matches.length > 0;

  useEffect(() => {
    fieldRef.current?.focus();
    fieldRef.current?.select();
  }, [openTick]);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      find.close();
    }
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (event.shiftKey) find.previous();
    else find.next();
  }

  return (
    <div
      role="search"
      className="absolute top-2 right-4 z-10 flex h-8 max-w-[calc(100%-2rem)] items-center gap-0.5 border border-border bg-popover pr-1 pl-2 shadow-lg"
    >
      <Search className="shrink-0 text-muted-foreground" />
      <input
        ref={fieldRef}
        type="text"
        value={query}
        onChange={(event) => find.search(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={COPY.placeholder}
        aria-label={COPY.label}
        spellCheck={false}
        className="h-full w-44 min-w-0 bg-transparent px-1.5 text-xs outline-none placeholder:text-muted-foreground"
      />
      <span
        role="status"
        className={cn(
          "min-w-14 shrink-0 text-right font-mono text-10 text-muted-foreground tabular-nums",
          query && !hasMatches && "text-destructive",
        )}
      >
        {query && (hasMatches ? COPY.count(current + 1, matches.length) : COPY.none)}
      </span>
      <Hint label={COPY.previous} side="bottom">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          disabled={!hasMatches}
          onClick={find.previous}
          aria-label={COPY.previous}
        >
          <ChevronUp />
        </Button>
      </Hint>
      <Hint label={COPY.next} side="bottom">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          disabled={!hasMatches}
          onClick={find.next}
          aria-label={COPY.next}
        >
          <ChevronDown />
        </Button>
      </Hint>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        onClick={find.close}
        aria-label={COMMON_COPY.close}
      >
        <X />
      </Button>
    </div>
  );
}
