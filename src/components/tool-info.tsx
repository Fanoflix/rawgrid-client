import { Info } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { COMMON_COPY } from "@/copy/common";
import { TOOL_REGISTRY, type ToolId } from "@/lib/tool-registry";
import { cn } from "@/lib/utils";

export interface ToolInfoProps {
  toolId: ToolId;
}

export function ToolInfo({ toolId }: ToolInfoProps) {
  const { name, summary, help } = TOOL_REGISTRY[toolId];
  if (!help) return null;

  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon-xs" }),
          "size-5 text-muted-foreground opacity-70 hover:opacity-100"
        )}
        aria-label={COMMON_COPY.helpFor(name)}
        delay={0}
      >
        <Info />
      </TooltipTrigger>
      <TooltipContent className="max-w-xs border border-border p-3 text-xs">
        <div className="flex flex-col gap-2.5 text-xs">
          <div className="flex flex-col gap-0">
            <h3 className="text-sm font-medium">{name}</h3>
            <p className="text-muted-foreground">{summary}</p>
          </div>
          <div className="h-px w-full bg-muted-foreground/30" />
          <div className="flex flex-col gap-1 text-muted-foreground">
            {help.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
