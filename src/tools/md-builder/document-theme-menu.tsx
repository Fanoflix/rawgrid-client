import { Palette } from "lucide-react";

import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MD_BUILDER_COPY } from "@/copy/md-builder";
import {
  DOCUMENT_SCHEMES,
  DOCUMENT_THEMES,
  DOCUMENT_WIDTHS,
  type DocumentAppearance,
} from "@/tools/md-builder/lib/document-appearance";

const COPY = MD_BUILDER_COPY.appearance;

interface DocumentThemeMenuProps {
  appearance: DocumentAppearance;
  onChange: (change: Partial<DocumentAppearance>) => void;
}

export function DocumentThemeMenu({
  appearance,
  onChange,
}: DocumentThemeMenuProps) {
  return (
    <DropdownMenu>
      <Hint label={COPY.hint(COPY.themes[appearance.theme])} side="bottom">
        <DropdownMenuTrigger
          render={<Button type="button" variant="outline" size="xs" />}
        >
          <Palette />
          <span className="@max-2xl:sr-only">{COPY.theme}</span>
        </DropdownMenuTrigger>
      </Hint>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{COPY.theme}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={appearance.theme}
            onValueChange={(theme) => onChange({ theme })}
          >
            {DOCUMENT_THEMES.map((theme) => (
              <DropdownMenuRadioItem
                key={theme}
                value={theme}
                className="cursor-pointer py-0.5"
              >
                <span
                  aria-hidden
                  data-md-theme={theme}
                  data-md-scheme={appearance.scheme}
                  className="md-swatch"
                >
                  {COPY.sample}
                </span>
                {COPY.themes[theme]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <OptionRow
          label={COPY.width}
          options={DOCUMENT_WIDTHS}
          optionLabels={COPY.widths}
          value={appearance.width}
          onSelect={(width) => onChange({ width })}
        />
        <OptionRow
          label={COPY.scheme}
          options={DOCUMENT_SCHEMES}
          optionLabels={COPY.schemes}
          value={appearance.scheme}
          onSelect={(scheme) => onChange({ scheme })}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface OptionRowProps<Option extends string> {
  label: string;
  options: readonly Option[];
  optionLabels: Record<Option, string>;
  value: Option;
  onSelect: (option: Option) => void;
}

function OptionRow<Option extends string>({
  label,
  options,
  optionLabels,
  value,
  onSelect,
}: OptionRowProps<Option>) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{label}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={value}
        onValueChange={onSelect}
        className="flex gap-1 px-2 pb-2"
      >
        {options.map((option) => (
          <DropdownMenuRadioItem
            key={option}
            value={option}
            className="flex-1 cursor-pointer justify-center border border-border px-1 py-1 pr-1 text-muted-foreground data-checked:border-foreground/50 data-checked:bg-foreground/8 data-checked:text-foreground *:data-[slot=dropdown-menu-radio-item-indicator]:hidden"
          >
            {optionLabels[option]}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  );
}
