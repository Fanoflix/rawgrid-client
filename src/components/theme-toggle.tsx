import { Button } from "@/components/ui/button";
import { COMMON_COPY } from "@/copy/common";
import { SHELL_COPY } from "@/copy/shell";
import { useThemeToggle } from "@/lib/use-theme-toggle";

interface ThemeToggleProps {
  variant?: "outline" | "ghost";
}

export function ThemeToggle({ variant = "outline" }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useThemeToggle();

  return (
    <Button
      type="button"
      variant={variant}
      size="xs"
      onClick={toggleTheme}
      aria-label={SHELL_COPY.toggleTheme}
    >
      {isDark ? COMMON_COPY.themeModes.dark : COMMON_COPY.themeModes.light}
    </Button>
  );
}
