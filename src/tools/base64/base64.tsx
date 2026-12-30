import type { ChangeEvent } from "react";
import { ArrowLeft, ArrowRight, TriangleAlert } from "lucide-react";

import { CopyButton } from "@/components/copy-button";
import { FontSizeButtons } from "@/components/font-size-buttons";
import { ToolInfo } from "@/components/tool-info";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { BASE64_COPY } from "@/copy/base64";
import { cn } from "@/lib/utils";
import { useBase64WithCommands as useBase64 } from "@/tools/base64/lib/use-base64-commands";

export function Base64Tool() {
  const {
    state,
    handleEncodedChange,
    handleDecodedChange,
    decode,
    encode,
    increaseFont,
    decreaseFont,
  } = useBase64();

  return (
    <div className="flex h-full w-full flex-col gap-0">
      <div
        data-overflow-tooltip
        className="flex h-8 items-center gap-1 border-b border-border px-1"
      >
        <ToolInfo toolId="base64" detailed={BASE64_COPY.help} />

        {!state.isInSync && (
          <span
            role="status"
            className="flex min-w-0 items-center gap-1 text-10 text-muted-foreground"
          >
            <TriangleAlert className="size-3 shrink-0 text-destructive" />
            <span className="truncate">{BASE64_COPY.outOfSync}</span>
          </span>
        )}
        <span className="ml-auto flex gap-0">
          <FontSizeButtons onIncrease={increaseFont} onDecrease={decreaseFont} />
        </span>
      </div>

      <div className="flex min-h-0 flex-1">
        <Base64Box
          label={BASE64_COPY.encoded}
          value={state.encoded}
          onChange={handleEncodedChange}
          placeholder={BASE64_COPY.encoded}
          error={state.encodedError}
          fontSize={state.fontSize}
          actionLabel={BASE64_COPY.decode}
          actionIcon={<ArrowRight className="size-3" />}
          onAction={() => decode()}
          copyLabel={BASE64_COPY.copyEncoded}
          isInSync={state.isInSync}
        />
        <Base64Box
          label={BASE64_COPY.decoded}
          value={state.decoded}
          onChange={handleDecodedChange}
          placeholder={BASE64_COPY.decoded}
          error={state.decodedError}
          fontSize={state.fontSize}
          actionLabel={BASE64_COPY.encode}
          actionIcon={<ArrowLeft className="size-3" />}
          onAction={() => encode()}
          copyLabel={BASE64_COPY.copyDecoded}
          isInSync={state.isInSync}
          className="border-l border-border"
        />
      </div>
    </div>
  );
}

interface Base64BoxProps {
  label: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder: string;
  error: string | null;
  fontSize: number;
  actionLabel: string;
  actionIcon: React.ReactNode;
  onAction: () => void;
  copyLabel: string;
  isInSync: boolean;
  className?: string;
}

function Base64Box({
  label,
  value,
  onChange,
  placeholder,
  error,
  fontSize,
  actionLabel,
  actionIcon,
  onAction,
  copyLabel,
  isInSync,
  className,
}: Base64BoxProps) {
  return (
    <div className={cn("flex min-w-0 flex-1 flex-col", className)}>
      <div className="flex h-7 shrink-0 items-center gap-1 border-b border-border px-1">
        <span className="bg-accent/50 p-1 font-mono text-10 text-muted-foreground">
          {label}
        </span>
        <Button
          type="button"
          variant={isInSync ? "secondary" : "default"}
          size="xs"
          className="ml-auto gap-1"
          onClick={onAction}
          aria-label={actionLabel}
        >
          {actionIcon}
          {actionLabel}
        </Button>
      </div>

      <div className="group relative min-h-0 flex-1">
        <Textarea
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className="h-full max-w-full min-h-0 w-full resize-none overflow-x-hidden overflow-y-auto font-mono font-thin whitespace-pre-wrap wrap-break-word field-sizing-fixed"
          style={{ fontSize }}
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
