import { describe, expect, it } from "vitest";
import { shuffle } from "./shuffle.ts";

describe("shuffle", () => {
  it("returns a permutation containing exactly the same items", () => {
    const input = ["a", "b", "c", "d"];
    const result = shuffle(input);
    expect(result).toHaveLength(input.length);
    expect([...result].sort()).toEqual([...input].sort());
  });

  it("does not mutate the input array", () => {
    const input = ["a", "b", "c", "d"];
    const copy = [...input];
    shuffle(input);
    expect(input).toEqual(copy);
  });

  it("can produce a different order across repeated calls", () => {
    const input = Array.from({ length: 20 }, (_, i) => i);
    const orders = new Set(
      Array.from({ length: 20 }, () => shuffle(input).join(",")),
    );
    expect(orders.size).toBeGreaterThan(1);
  });
});
