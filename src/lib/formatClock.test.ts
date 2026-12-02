import { describe, expect, it } from "vitest";
import { formatClock } from "./formatClock.ts";

describe("formatClock", () => {
  it("formats whole minutes", () => {
    expect(formatClock(600)).toBe("10:00");
  });

  it("zero-pads seconds under 10", () => {
    expect(formatClock(305)).toBe("5:05");
  });

  it("formats zero as 0:00", () => {
    expect(formatClock(0)).toBe("0:00");
  });
});
