import { describe, expect, it } from "vitest";
import { SHEET_READING_SECONDS, sheetMinutesLeft, sheetSecondsLeft } from "./sheetProgress.ts";

describe("sheetSecondsLeft", () => {
  const start = "2026-01-01T10:00:00.000Z";
  const at = (seconds: number) => new Date(start).getTime() + seconds * 1000;

  it("counts from the start time and stays between 0 and 10 minutes", () => {
    expect(sheetSecondsLeft(start, at(-5))).toBe(SHEET_READING_SECONDS);
    expect(sheetSecondsLeft(start, at(0))).toBe(SHEET_READING_SECONDS);
    expect(sheetSecondsLeft(start, at(240))).toBe(360);
    expect(sheetSecondsLeft(start, at(3600))).toBe(0);
  });
});

describe("sheetMinutesLeft", () => {
  const start = "2026-01-01T10:00:00.000Z";
  const startMs = new Date(start).getTime();

  it("is the full 10 minutes right at the start", () => {
    expect(sheetMinutesLeft(start, startMs)).toBe(SHEET_READING_SECONDS / 60);
  });

  it("rounds up partial minutes so it only hits 0 once time is fully up", () => {
    expect(sheetMinutesLeft(start, startMs + 9 * 60 * 1000 + 1000)).toBe(1);
  });

  it("never goes negative once time is up", () => {
    expect(sheetMinutesLeft(start, startMs + 20 * 60 * 1000)).toBe(0);
  });
});
