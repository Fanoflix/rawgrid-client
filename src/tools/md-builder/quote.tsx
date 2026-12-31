import type { ReactNode } from "react";

interface QuoteProps {
  children: ReactNode;
}

export function Quote({ children }: QuoteProps) {
  return (
    <p className="border-l-2 border-primary/60 bg-secondary/40 px-2 py-0.5 text-11 text-foreground/80 wrap-break-word">
      {children}
    </p>
  );
}
