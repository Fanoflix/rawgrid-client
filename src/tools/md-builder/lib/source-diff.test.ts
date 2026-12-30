import { describe, expect, it } from "vitest";

import {
  hasSourceChanges,
  sourceDiff,
} from "@/tools/md-builder/lib/source-diff";

describe("sourceDiff", () => {
  it("reports nothing for the same text", () => {
    const diff = sourceDiff("same text", "same text");
    expect(diff).toEqual({ insertions: [], removals: [] });
    expect(hasSourceChanges(diff)).toBe(false);
  });

  it("marks inserted words by their position in the new text", () => {
    const after = "the quick brown fox";
    const diff = sourceDiff("the brown fox", after);
    expect(diff.removals).toEqual([]);
    expect(
      diff.insertions.map(({ start, end }) => after.slice(start, end))
    ).toEqual(["quick "]);
  });

  it("keeps removed text and where it was removed in the new text", () => {
    const after = "keep this";
    const diff = sourceDiff("keep all of this", after);
    expect(diff.insertions).toEqual([]);
    expect(diff.removals).toHaveLength(1);
    expect(diff.removals[0].text).toBe("all of ");
    expect(after.slice(0, diff.removals[0].at)).toBe("keep ");
  });

  it("reports a replacement as a removal and an insertion at the same place", () => {
    const after = "status: done";
    const diff = sourceDiff("status: draft", after);
    expect(diff.insertions).toHaveLength(1);
    expect(diff.removals).toHaveLength(1);
    expect(diff.removals[0].at).toBe(diff.insertions[0].start);
    expect(after.slice(diff.insertions[0].start, diff.insertions[0].end)).toContain("done");
    expect(diff.removals[0].text).toContain("draft");
  });

  it("handles a whole new paragraph", () => {
    const before = "# title\n\nfirst\n";
    const after = "# title\n\nfirst\n\nsecond paragraph\n";
    const diff = sourceDiff(before, after);
    expect(
      diff.insertions.map(({ start, end }) => after.slice(start, end)).join("")
    ).toContain("second paragraph");
  });
});
