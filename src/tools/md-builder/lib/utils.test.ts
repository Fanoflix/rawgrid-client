import { describe, expect, it } from "vitest";

import {
  describeThreads,
  agentBriefFor,
  firstLineOf,
  imageMarkdown,
  agentGuide,
  orderSessions,
  relativeImagePath,
  resolveImageSource,
  sessionHostLabel,
  shortenHomeFolder,
  sessionLabel,
  timeSince,
} from "@/tools/md-builder/lib/utils";

describe("agentBriefFor", () => {
  it("names the file and quotes its first line so the agent can tell same-named files apart", () => {
    const brief = agentBriefFor("plan.md", "\n\n# Data Room `v2` plan\n\nbody");
    expect(brief.split("\n")[0]).toBe(
      "Review the comments in `plan.md`. Its first line is `# Data Room 'v2' plan`. Find it in this project. If you can't, or several files match, ask me which one."
    );
  });

  it("leaves the first-line hint out when the document is empty", () => {
    expect(agentBriefFor("plan.md", "").split("\n")[0]).toBe(
      "Review the comments in `plan.md`. Find it in this project. If you can't, or several files match, ask me which one."
    );
  });

  it("cuts very long first lines", () => {
    expect(firstLineOf("x".repeat(200))).toHaveLength(80);
  });
});

describe("agent sessions in the live panel", () => {
  const session = (
    id: string,
    isAgentActive: boolean,
    hostKind: "terminal" | "background" | "unknown",
    startedAt: string,
    name: string | null = null
  ) => ({
    id,
    name,
    isAgentActive,
    hostKind,
    startedAt,
    isTaken: false,
    canWake: false,
  });

  it("lists active sessions first, then terminals, then background ones, newest first", () => {
    const ordered = orderSessions([
      session("spare", false, "background", "2026-10-22T09:00:00Z"),
      session("old-terminal", false, "terminal", "2026-10-22T08:00:00Z"),
      session("new-terminal", false, "terminal", "2026-10-22T10:00:00Z"),
      session("reviewing", true, "terminal", "2026-10-22T07:00:00Z"),
    ]);
    expect(ordered.map((entry) => entry.id)).toEqual(["reviewing", "new-terminal", "old-terminal", "spare"]);
  });

  it("keeps a named background chat above unnamed background processes", () => {
    const ordered = orderSessions([
      session("spare", false, "background", "2026-10-22T11:00:00Z"),
      session("named", false, "background", "2026-10-22T08:00:00Z", "review plan"),
      session("terminal", false, "terminal", "2026-10-22T07:00:00Z"),
    ]);
    expect(ordered.map((entry) => entry.id)).toEqual(["named", "terminal", "spare"]);
  });

  it("puts chats that answer on their own first and chats in use last", () => {
    const ordered = orderSessions([
      { ...session("taken", true, "terminal", "2026-10-22T11:00:00Z", "in use"), isTaken: true, canWake: true },
      session("named", false, "terminal", "2026-10-22T10:00:00Z", "review plan"),
      { ...session("wakes", false, "background", "2026-10-22T08:00:00Z"), canWake: true },
    ]);
    expect(ordered.map((entry) => entry.id)).toEqual(["wakes", "named", "taken"]);
  });

  it("tells a chat that can be woken to end its turn, and any other to keep listening", () => {
    expect(agentGuide(true)).toContain("end your turn");
    expect(agentGuide(true)).not.toContain("wait_for_activity");
    expect(agentGuide(false)).toContain("wait_for_activity");
  });

  it("shows the chat's own name when it has one", () => {
    expect(sessionLabel({ name: "review plan", agentName: "claude-code" })).toBe("review plan");
    expect(sessionLabel({ name: null, agentName: "claude-code" })).toBe("claude-code");
    expect(sessionLabel({ name: null, agentName: null })).toBe("Agent");
  });

  it("describes where the agent runs", () => {
    expect(sessionHostLabel("terminal", "VSCodium")).toBe("VSCodium terminal");
    expect(sessionHostLabel("terminal", null)).toBe("Terminal");
    expect(sessionHostLabel("background", null)).toBe("Background, no terminal");
    expect(sessionHostLabel("unknown", null)).toBeNull();
  });

  it("says how long ago a session started", () => {
    const now = Date.parse("2026-10-22T10:00:00Z");
    expect(timeSince("2026-10-22T09:59:30Z", now)).toBe("just now");
    expect(timeSince("2026-10-22T09:57:00Z", now)).toBe("3m ago");
    expect(timeSince("2026-10-22T07:30:00Z", now)).toBe("2h ago");
    expect(timeSince("2026-10-20T10:00:00Z", now)).toBe("2d ago");
  });
});

describe("shortenHomeFolder", () => {
  it("replaces the home folder and keeps the rest of the path", () => {
    expect(shortenHomeFolder("/Users/ada/repos/shop-api")).toBe("~/repos/shop-api");
    expect(shortenHomeFolder("/home/ada/shop")).toBe("~/shop");
    expect(shortenHomeFolder("C:\\Users\\ada\\shop")).toBe("~\\shop");
    expect(shortenHomeFolder("/Users/ada")).toBe("~");
  });

  it("leaves other folders alone", () => {
    expect(shortenHomeFolder("/srv/Users/ada")).toBe("/srv/Users/ada");
    expect(shortenHomeFolder("/Users")).toBe("/Users");
  });
});

describe("image paths", () => {
  const documentPath = "/repo/docs/plan.md";

  it("writes the image path relative to the document and encodes spaces", () => {
    expect(relativeImagePath(documentPath, "/repo/docs/images/users won't do that.png")).toBe(
      "images/users%20won't%20do%20that.png"
    );
    expect(relativeImagePath(documentPath, "/repo/assets/meme.png")).toBe("../assets/meme.png");
    expect(relativeImagePath(documentPath, "/repo/docs/meme.png")).toBe("meme.png");
    expect(imageMarkdown("meme", "images/meme.png")).toBe("![meme](images/meme.png)");
  });

  it("resolves a written path back to the file and leaves urls alone", () => {
    expect(resolveImageSource(documentPath, "images/users%20won't%20do%20that.png")).toBe(
      "/repo/docs/images/users won't do that.png"
    );
    expect(resolveImageSource(documentPath, "./../assets/meme.png")).toBe("/repo/assets/meme.png");
    expect(resolveImageSource(documentPath, "/abs/meme.png")).toBe("/abs/meme.png");
    expect(resolveImageSource(documentPath, "https://example.com/a.png")).toBeNull();
    expect(resolveImageSource(documentPath, "data:image/png;base64,AA")).toBeNull();
  });
});

describe("describeThreads", () => {
  it("shows new threads before the comment count", () => {
    expect(describeThreads(2, 5)).toBe("2 new");
    expect(describeThreads(0, 1)).toBe("1 comment");
  });

  it("shows nothing when there are no comments", () => {
    expect(describeThreads(0, 0)).toBeNull();
  });
});
