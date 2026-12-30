import { describe, expect, it } from "vitest";

import { formatTimeLeft, parseClockText } from "@/tools/timer/lib/utils";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

describe("formatTimeLeft", () => {
  it("leaves the hours out under an hour", () => {
    expect(formatTimeLeft(24 * MINUTE + 36 * SECOND)).toBe("24:36");
  });

  it("shows the hours from one hour up", () => {
    expect(formatTimeLeft(HOUR + 2 * MINUTE + 3 * SECOND)).toBe("01:02:03");
  });
});

describe("parseClockText", () => {
  it("reads minutes and seconds, or hours too", () => {
    expect(parseClockText("25:00")).toBe(25 * MINUTE);
    expect(parseClockText(" 1:30:05 ")).toBe(HOUR + 30 * MINUTE + 5 * SECOND);
  });

  it("ignores text that is not a clock time", () => {
    expect(parseClockText("90")).toBeNull();
    expect(parseClockText("10:xx")).toBeNull();
    expect(parseClockText("1:2:3:4")).toBeNull();
  });
});
