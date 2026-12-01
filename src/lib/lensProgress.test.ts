import { describe, expect, it } from "vitest";
import {
  isChallengeCorrect,
  summarizeLensChallenges,
  type LensChallengeOutcome,
} from "./lensProgress.ts";

describe("isChallengeCorrect", () => {
  it("is true when the chosen option matches the correct option", () => {
    expect(isChallengeCorrect("L1-a", "L1-a")).toBe(true);
  });

  it("is false otherwise", () => {
    expect(isChallengeCorrect("L1-b", "L1-a")).toBe(false);
  });
});

describe("summarizeLensChallenges", () => {
  it("counts each distinct lens once", () => {
    const results: LensChallengeOutcome[] = [
      { lensId: "L1", correct: true, isRepeat: false },
      { lensId: "L2", correct: false, isRepeat: false },
    ];
    expect(summarizeLensChallenges(results)).toEqual({
      completed: 2,
      correct: 1,
    });
  });

  it("does not let a repeat inflate the completed or correct count", () => {
    const results: LensChallengeOutcome[] = [
      { lensId: "L1", correct: false, isRepeat: false },
      { lensId: "L1", correct: true, isRepeat: true },
    ];
    // First attempt (the one that counts) was wrong; the repeat doesn't fix it.
    expect(summarizeLensChallenges(results)).toEqual({
      completed: 1,
      correct: 0,
    });
  });

  it("ignores a repeat entirely if the first attempt is missing from the list", () => {
    const results: LensChallengeOutcome[] = [
      { lensId: "L1", correct: true, isRepeat: true },
    ];
    expect(summarizeLensChallenges(results)).toEqual({
      completed: 0,
      correct: 0,
    });
  });

  it("returns zero for no results", () => {
    expect(summarizeLensChallenges([])).toEqual({ completed: 0, correct: 0 });
  });
});
