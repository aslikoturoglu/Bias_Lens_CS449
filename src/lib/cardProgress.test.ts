import { describe, expect, it } from "vitest";
import { allCardsDone, distinctIds } from "./cardProgress.ts";

const scenarios = ["S01", "S02", "S03", "S04", "S05", "S06", "S07", "S08"];
const lenses = ["L1", "L2", "L3", "L4"];

describe("allCardsDone", () => {
  it("needs all 8 scenarios and all 4 lenses", () => {
    expect(allCardsDone(scenarios, lenses)).toBe(true);
    expect(allCardsDone(scenarios.slice(1), lenses)).toBe(false);
    expect(allCardsDone(scenarios, lenses.slice(1))).toBe(false);
  });

  it("does not count a repeated card twice", () => {
    const repeated = [...scenarios.slice(1), "S02"];
    expect(repeated).toHaveLength(8);
    expect(allCardsDone(repeated, lenses)).toBe(false);
    expect(distinctIds(repeated)).toHaveLength(7);
  });
});
