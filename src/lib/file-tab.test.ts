import { describe, expect, it } from "vitest";

import { scopedToolKey, staleFileTabIds, withFileParam } from "@/lib/file-tab";

describe("scopedToolKey", () => {
  it("keeps each file tab's state apart from the normal tab's", () => {
    expect(scopedToolKey("md-builder", null)).toBe("md-builder");
    expect(scopedToolKey("md-builder", "ab12cd34")).toBe("md-builder@ab12cd34");
  });
});

describe("withFileParam", () => {
  const href = "https://fanoflix.github.io/rawgrid-client/tools?file=new&x=1#top";

  it("swaps the launch marker for the file's id", () => {
    expect(withFileParam(href, "ab12cd34")).toBe("/rawgrid-client/tools?file=ab12cd34&x=1#top");
  });

  it("removes the marker when no file arrived", () => {
    expect(withFileParam(href, null)).toBe("/rawgrid-client/tools?x=1#top");
  });
});

describe("staleFileTabIds", () => {
  const record = (id: string, openedAt: number, unsavedSince: number | null = null) => ({
    id,
    openedAt,
    unsavedSince,
  });

  it("drops the files opened longest ago", () => {
    expect(staleFileTabIds([record("old", 1), record("new", 3), record("mid", 2)], 2)).toEqual(["old"]);
  });

  it("never drops a file with unsaved comments", () => {
    expect(staleFileTabIds([record("old", 1, 99), record("mid", 2), record("new", 3)], 1)).toEqual(["mid"]);
  });
});
