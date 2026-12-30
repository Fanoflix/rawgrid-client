import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { chatNameFor } from "./chat-name.js";

let folder = "";

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "chat-name-"));
});

afterEach(() => rm(folder, { recursive: true }));

describe("chatNameFor", () => {
  it("finds the name of the nearest process that has one", async () => {
    await writeFile(join(folder, "20.json"), JSON.stringify({ pid: 20, name: " Sandboxed AI " }));
    await writeFile(join(folder, "30.json"), JSON.stringify({ pid: 30, name: "outer chat" }));
    expect(chatNameFor([10, 20, 30], folder)).toBe("Sandboxed AI");
  });

  it("picks up a rename on the next call", async () => {
    await writeFile(join(folder, "20.json"), JSON.stringify({ name: "before" }));
    expect(chatNameFor([20], folder)).toBe("before");
    await writeFile(join(folder, "20.json"), JSON.stringify({ name: "after" }));
    expect(chatNameFor([20], folder)).toBe("after");
  });

  it("answers null when nothing usable is there", async () => {
    await writeFile(join(folder, "1.json"), "not json");
    await writeFile(join(folder, "2.json"), JSON.stringify({ name: 7 }));
    await writeFile(join(folder, "3.json"), JSON.stringify({ name: "  " }));
    await writeFile(join(folder, "4.json"), "null");
    expect(chatNameFor([1, 2, 3, 4, 5], folder)).toBeNull();
  });
});
