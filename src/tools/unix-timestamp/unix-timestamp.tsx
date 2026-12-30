import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CopyButton } from "@/components/copy-button";
import { Hint } from "@/components/hint";
import { Input } from "@/components/ui/input";
import { UNIX_TIMESTAMP_COPY } from "@/copy/unix-timestamp";
import { cn } from "@/lib/utils";
import { useUnixTimestampWithCommands as useUnixTimestamp } from "@/tools/unix-timestamp/lib/use-unix-timestamp-commands";

export function UnixTimestampTool() {
  const {
    state,
    output,
    formatOptions,
    handleInputChange,
    handleFormatChange,
  } = useUnixTimestamp();
  const formatItems = formatOptions.map((option) => ({
    value: option.id,
    label: option.label,
  }));

  return (
    <div className="flex h-full w-full flex-col gap-0">
      <div
        data-overflow-tooltip
        className="flex h-8 w-full shrink-0 items-center gap-1 border-b border-border px-1"
      >
        <Input
          value={state.input}
          onChange={handleInputChange}
          placeholder={UNIX_TIMESTAMP_COPY.inputPlaceholder}
          className="h-full min-w-0 flex-1 rounded-none px-1 font-mono"
        />
        <Select
          value={state.format}
          items={formatItems}
          onValueChange={(value) => handleFormatChange(value ?? "date-string")}
        >
          <SelectTrigger size="xs" className="border-border bg-background">
            <SelectValue placeholder={UNIX_TIMESTAMP_COPY.formatPlaceholder} />
          </SelectTrigger>
          <SelectContent>
            {formatOptions.map((option) => (
              <SelectItem key={option.id} value={option.id}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-0 overflow-y-auto">
        <TimestampOutputRow
          label={UNIX_TIMESTAMP_COPY.gmt}
          copyLabel={UNIX_TIMESTAMP_COPY.copyGmt}
          value={output.gmt}
        />
        <TimestampOutputRow
          label={UNIX_TIMESTAMP_COPY.local}
          copyLabel={UNIX_TIMESTAMP_COPY.copyLocal}
          value={output.local}
        />
        <PrettyDateOutputRow
          date={output.prettyDate}
          time={output.prettyTime}
          displayValue={output.prettyDisplay}
        />
      </div>
    </div>
  );
}

interface TimestampOutputRowProps {
  label: string;
  copyLabel: string;
  value: string;
  className?: string;
}

function PrettyDateOutputRow({
  date,
  time,
  displayValue,
}: {
  date: string;
  time: string;
  displayValue: string;
}) {
  const hasPretty = Boolean(date && time);
  return (
    <div className="group relative flex min-h-10 w-full flex-1 shrink-0 flex-col items-center justify-center px-1 text-center text-base leading-5">
      {hasPretty ? (
        <>
          <span className="font-sans font-bold">{date}</span>{" "}
          <span className="font-sans font-medium">{time}</span>
        </>
      ) : (
        displayValue
      )}
      <div className="font-sans absolute right-1 top-1 flex gap-0 opacity-0 transition-opacity group-hover:opacity-100">
        <CopyButton value={displayValue} ariaLabel={UNIX_TIMESTAMP_COPY.copyPrettyDate} />
      </div>
    </div>
  );
}

function TimestampOutputRow({
  label,
  copyLabel,
  value,
  className,
}: TimestampOutputRowProps) {
  return (
    <div
      className={cn(
        "group relative font-mono px-1 py-0.5 text-xs min-h-8 shrink-0 border-b border-border",
        className
      )}
    >
      <Hint label={value} side="right">
        <p className="line-clamp-2 leading-4.5">
          <span className="bg-accent/50 px-1 py-0.5 text-muted-foreground">{label}</span>{" "}
          {value}
        </p>
      </Hint>
      <div className="font-sans absolute right-1 top-1 flex gap-0 opacity-0 transition-opacity group-hover:opacity-100">
        <CopyButton value={value} ariaLabel={copyLabel} />
      </div>
    </div>
  );
}
