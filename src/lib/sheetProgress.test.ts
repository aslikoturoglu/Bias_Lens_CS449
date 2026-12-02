import { describe, expect, it } from "vitest";
import { SHEET_READING_SECONDS, sheetMinutesLeft } from "./sheetProgress.ts";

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
