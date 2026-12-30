import type { ReactNode } from "react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { InfoIcon } from "lucide-react";
import { COMMON_COPY } from "@/copy/common";
import { TOOL_COPY } from "@/copy/tools";
import type { ToolId } from "@/lib/tool-registry";
import { cn } from "@/lib/utils";
import { buttonVariants } from "./ui/button";

export interface ToolInfoProps {
  toolId: ToolId;
  detailed: ReactNode;
}

export function ToolInfo({ toolId, detailed }: ToolInfoProps) {
  const { name, summary } = TOOL_COPY[toolId];

  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
        aria-label={COMMON_COPY.helpFor(name)}
        delay={0}
      >
        <div className="flex items-center gap-1">
          {COMMON_COPY.help} <InfoIcon />
        </div>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs border border-border p-3 text-xs">
        <div className="flex flex-col gap-2.5 text-xs">
          <div className="flex flex-col gap-0">
            <h3 className="text-sm font-medium">{name}</h3>
            <p className="text-muted-foreground">{summary}</p>
          </div>

          {Boolean(detailed) && (
            <div className="h-px w-full bg-muted-foreground/30" />
          )}
          <div className="text-muted-foreground text-xs">{detailed}</div>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
