import { describe, expect, it } from "vitest";

import {
  DEFAULT_DOCUMENT_APPEARANCE,
  deserializeDocumentAppearance,
  serializeDocumentAppearance,
} from "@/tools/md-builder/lib/document-appearance";

describe("deserializeDocumentAppearance", () => {
  it("reads back what was saved", () => {
    const saved = { theme: "latex", width: "wide", scheme: "dark" } as const;
    expect(deserializeDocumentAppearance(serializeDocumentAppearance(saved))).toEqual(saved);
  });

  it("replaces only the options it does not know", () => {
    expect(
      deserializeDocumentAppearance('{"theme":"removed-theme","width":"full","scheme":4}')
    ).toEqual({ theme: "simple", width: "full", scheme: "auto" });
  });

  it("falls back to the defaults for broken values", () => {
    expect(deserializeDocumentAppearance("{oops")).toEqual(DEFAULT_DOCUMENT_APPEARANCE);
    expect(deserializeDocumentAppearance("null")).toEqual(DEFAULT_DOCUMENT_APPEARANCE);
  });
});
