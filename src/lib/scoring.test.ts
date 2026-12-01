import { describe, expect, it } from "vitest";
import { isLensCorrect, scoreMarking } from "./scoring.ts";

describe("scoreMarking", () => {
  it("counts a perfect match as all hits, no misses or false alarms", () => {
    expect(scoreMarking([1, 2, 4], [1, 2, 4])).toEqual({
      hits: 3,
      falseAlarms: 0,
      misses: 0,
    });
  });

  it("counts marks outside the intended set as false alarms", () => {
    expect(scoreMarking([1, 2, 3], [1, 2])).toEqual({
      hits: 2,
      falseAlarms: 1,
      misses: 0,
    });
  });

  it("counts intended sentences the user did not mark as misses", () => {
    expect(scoreMarking([1], [1, 2, 3])).toEqual({
      hits: 1,
      falseAlarms: 0,
      misses: 2,
    });
  });

  it("handles no marks and no intended sentences (control scenario, no issue)", () => {
    expect(scoreMarking([], [])).toEqual({ hits: 0, falseAlarms: 0, misses: 0 });
  });

  it("counts every mark as a false alarm when nothing was intended (over-flagging)", () => {
    expect(scoreMarking([1, 2], [])).toEqual({
      hits: 0,
      falseAlarms: 2,
      misses: 0,
    });
  });
});

describe("isLensCorrect", () => {
  it("is true when the chosen lens matches the target lens", () => {
    expect(isLensCorrect("L1", "L1")).toBe(true);
  });

  it("is false when the chosen lens does not match", () => {
    expect(isLensCorrect("L1", "L4")).toBe(false);
  });
});
