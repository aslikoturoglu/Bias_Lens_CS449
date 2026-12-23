import { describe, expect, it } from "vitest";
import { SHEET_READING_SECONDS, sheetSecondsLeft } from "./sheetProgress.ts";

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
