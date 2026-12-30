import { describe, expect, it } from "vitest";

import { readJwtAlgorithm } from "@/tools/jwt-decoder/lib/utils";

function tokenWithHeader(header: object) {
  return `${btoa(JSON.stringify(header))}.${btoa("{}")}.signature`;
}

describe("readJwtAlgorithm", () => {
  it("reads the algorithm from the header", () => {
    expect(readJwtAlgorithm(tokenWithHeader({ alg: "HS256", typ: "JWT" }))).toBe("HS256");
  });

  it("returns null for text that is not a token", () => {
    expect(readJwtAlgorithm("not a token")).toBeNull();
    expect(readJwtAlgorithm("")).toBeNull();
  });

  it("returns null when the header has no algorithm", () => {
    expect(readJwtAlgorithm(tokenWithHeader({ typ: "JWT" }))).toBeNull();
  });
});
