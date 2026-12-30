import { useCallback, useEffect } from "react";

import { subscribe } from "@/lib/command-bus";
import { useToolState } from "@/lib/use-tool-state";
import {
  DEFAULT_DOCUMENT_APPEARANCE,
  DOCUMENT_THEME_COMMAND,
  deserializeDocumentAppearance,
  isDocumentTheme,
  serializeDocumentAppearance,
  type DocumentAppearance,
} from "@/tools/md-builder/lib/document-appearance";

export function useDocumentAppearance() {
  const { value: appearance, setValue: setAppearance } =
    useToolState<DocumentAppearance>({
      tool: "md-builder:appearance",
      initialValue: DEFAULT_DOCUMENT_APPEARANCE,
      serialize: serializeDocumentAppearance,
      deserialize: deserializeDocumentAppearance,
    });

  const changeAppearance = useCallback(
    (change: Partial<DocumentAppearance>) =>
      setAppearance((current) => ({ ...current, ...change })),
    [setAppearance]
  );

  useEffect(
    () =>
      subscribe(DOCUMENT_THEME_COMMAND, (theme) => {
        if (isDocumentTheme(theme)) changeAppearance({ theme });
      }),
    [changeAppearance]
  );

  return { appearance, changeAppearance };
}
