import { describe, expect, it } from "vitest";
import { parseCardCode } from "./codes.ts";

describe("parseCardCode — scenario codes", () => {
  it("accepts the exact printed QR value", () => {
    expect(parseCardCode("BL-S01")).toEqual({ kind: "scenario", id: "S01" });
  });

  it("accepts the short form", () => {
    expect(parseCardCode("S01")).toEqual({ kind: "scenario", id: "S01" });
  });

  it("accepts a short form without the leading zero", () => {
    expect(parseCardCode("s1")).toEqual({ kind: "scenario", id: "S01" });
  });

  it("accepts lowercase and a space instead of a hyphen", () => {
    expect(parseCardCode("bl s01")).toEqual({ kind: "scenario", id: "S01" });
  });

  it("accepts a bare number only when scenario context is given", () => {
    expect(parseCardCode("1", "scenario")).toEqual({ kind: "scenario", id: "S01" });
    expect(parseCardCode("1")).toEqual({ kind: "invalid" });
  });

  it("rejects a scenario number out of range", () => {
    expect(parseCardCode("S09")).toEqual({ kind: "invalid" });
    expect(parseCardCode("S00")).toEqual({ kind: "invalid" });
  });
});

describe("parseCardCode — lens codes", () => {
  it("accepts the exact printed QR value", () => {
    expect(parseCardCode("BL-L1")).toEqual({ kind: "lens", id: "L1" });
  });

  it("accepts lowercase with a hyphen", () => {
    expect(parseCardCode("bl-l2")).toEqual({ kind: "lens", id: "L2" });
  });

  it("accepts the short form", () => {
    expect(parseCardCode("L4")).toEqual({ kind: "lens", id: "L4" });
  });

  it("accepts a bare number only when lens context is given", () => {
    expect(parseCardCode("2", "lens")).toEqual({ kind: "lens", id: "L2" });
    expect(parseCardCode("2")).toEqual({ kind: "invalid" });
  });

  it("rejects a lens number out of range", () => {
    expect(parseCardCode("L0")).toEqual({ kind: "invalid" });
    expect(parseCardCode("L5")).toEqual({ kind: "invalid" });
  });
});

describe("parseCardCode — invalid input", () => {
  it("rejects empty or garbage input", () => {
    expect(parseCardCode("")).toEqual({ kind: "invalid" });
    expect(parseCardCode("   ")).toEqual({ kind: "invalid" });
    expect(parseCardCode("hello")).toEqual({ kind: "invalid" });
    expect(parseCardCode("BL-X01")).toEqual({ kind: "invalid" });
  });

  it("ignores out-of-range bare numbers even with context", () => {
    expect(parseCardCode("9", "scenario")).toEqual({ kind: "invalid" });
    expect(parseCardCode("5", "lens")).toEqual({ kind: "invalid" });
  });
});
