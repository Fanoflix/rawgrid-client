import { Search } from "lucide-react";

import { OPEN_COMMAND_PALETTE } from "@/components/command-palette";
import { Kbd } from "@/components/kbd";
import { Button } from "@/components/ui/button";
import { COMMAND_PALETTE_COPY } from "@/copy/command-palette";
import { dispatch } from "@/lib/command-bus";
import { IS_MAC, MOD_KEY_LABEL } from "@/lib/utils";

export function CommandPaletteTrigger() {
  return (
    <Button
      type="button"
      size="xs"
      variant="ghost"
      onClick={() => dispatch(OPEN_COMMAND_PALETTE)}
      aria-label={COMMAND_PALETTE_COPY.open}
      aria-keyshortcuts={IS_MAC ? "Meta+K" : "Control+K"}
      className="w-72 shrink-0 justify-start bg-foreground/6 gap-2.5 font-normal text-muted-foreground"
    >
      <Search />
      <span className="flex-1 truncate text-left">{COMMAND_PALETTE_COPY.trigger}</span>
      <Kbd keys={[MOD_KEY_LABEL, "K"]} />
    </Button>
  );
}
