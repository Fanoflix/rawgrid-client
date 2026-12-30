import { createContext, useContext } from "react";
import {
  Group,
  Panel,
  Separator,
  type GroupProps,
  type SeparatorProps,
} from "react-resizable-panels";

import { cn } from "@/lib/utils";

type ResizableDirection = "horizontal" | "vertical";

const ResizableDirectionContext =
  createContext<ResizableDirection>("horizontal");

export interface ResizablePanelGroupProps
  extends Omit<GroupProps, "orientation"> {
  direction?: ResizableDirection;
}

function ResizablePanelGroup({
  className,
  direction = "horizontal",
  ...props
}: ResizablePanelGroupProps) {
  return (
    <ResizableDirectionContext.Provider value={direction}>
      <Group
        orientation={direction}
        className={cn(
          "flex h-full w-full",
          direction === "vertical" ? "flex-col" : "flex-row",
          className
        )}
        {...props}
      />
    </ResizableDirectionContext.Provider>
  );
}

const ResizablePanel = Panel;

const HANDLE_VARIANTS = {
  line: {
    base: "focus-visible:ring-1 focus-visible:ring-ring/50 bg-foreground/13 data-[separator=active]:bg-red-400 data-[separator=hover]:bg-red-400 data-[separator=active]:dark:bg-red-800 data-[separator=hover]:dark:bg-red-800",
    vertical: "h-px w-full",
    horizontal: "h-full w-px",
  },
  gap: {
    base: "grid-divider",
    vertical: "",
    horizontal: "",
  },
} as const;

interface ResizableHandleProps extends SeparatorProps {
  variant?: keyof typeof HANDLE_VARIANTS;
  withHandle?: boolean;
  joinsStart?: boolean;
  joinsEnd?: boolean;
}

function ResizableHandle({
  className,
  variant = "line",
  withHandle = false,
  joinsStart = false,
  joinsEnd = false,
  ...props
}: ResizableHandleProps) {
  const direction = useContext(ResizableDirectionContext);
  const look = HANDLE_VARIANTS[variant];

  return (
    <Separator
      data-direction={direction}
      className={cn(
        "relative flex items-center justify-center outline-none",
        look.base,
        look[direction],
        className
      )}
      {...props}
    >
      {withHandle ? (
        <div className="bg-border pointer-events-none size-3" />
      ) : null}
      {joinsStart && <span data-junction="start" />}
      {joinsEnd && <span data-junction="end" />}
    </Separator>
  );
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup };
