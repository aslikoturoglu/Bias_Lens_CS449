import { describe, expect, it } from "vitest";
import {
  defaultConditionAfter,
  formatParticipantId,
  isParticipantIdTaken,
  isValidParticipantIdFormat,
  nextParticipantNumber,
  normalizeParticipantIdInput,
  parseParticipantId,
  setOrderForParticipantId,
  validateFullName,
} from "./registration.ts";

describe("formatParticipantId", () => {
  it("zero-pads to three digits", () => {
    expect(formatParticipantId(1)).toBe("P001");
    expect(formatParticipantId(42)).toBe("P042");
    expect(formatParticipantId(123)).toBe("P123");
  });
});

describe("parseParticipantId", () => {
  it("parses a well-formed id", () => {
    expect(parseParticipantId("P007")).toBe(7);
  });

  it("rejects malformed ids", () => {
    expect(parseParticipantId("p007")).toBeNull();
    expect(parseParticipantId("P7")).toBeNull();
    expect(parseParticipantId("P0007")).toBeNull();
    expect(parseParticipantId("S01")).toBeNull();
    expect(parseParticipantId("")).toBeNull();
  });
});

describe("isValidParticipantIdFormat", () => {
  it("accepts P + 3 digits only", () => {
    expect(isValidParticipantIdFormat("P001")).toBe(true);
    expect(isValidParticipantIdFormat("P999")).toBe(true);
    expect(isValidParticipantIdFormat("P1")).toBe(false);
    expect(isValidParticipantIdFormat("X001")).toBe(false);
  });
});

describe("setOrderForParticipantId", () => {
  it("assigns A->B to odd numbers and B->A to even numbers", () => {
    expect(setOrderForParticipantId("P001")).toBe("A->B");
    expect(setOrderForParticipantId("P002")).toBe("B->A");
    expect(setOrderForParticipantId("P003")).toBe("A->B");
    expect(setOrderForParticipantId("P010")).toBe("B->A");
  });

  it("returns null for an invalid id", () => {
    expect(setOrderForParticipantId("bad")).toBeNull();
  });
});

describe("nextParticipantNumber", () => {
  it("starts at 1 when there are no participants", () => {
    expect(nextParticipantNumber([])).toBe(1);
  });

  it("returns one past the highest existing number when there is no gap", () => {
    expect(nextParticipantNumber(["P001", "P002", "P003"])).toBe(4);
  });

  it("fills the lowest gap left by a deleted participant", () => {
    expect(nextParticipantNumber(["P001", "P002", "P005"])).toBe(3);
  });

  it("ignores malformed ids", () => {
    expect(nextParticipantNumber(["P001", "garbage"])).toBe(2);
  });
});

describe("normalizeParticipantIdInput", () => {
  it("trims whitespace and uppercases letters", () => {
    expect(normalizeParticipantIdInput("  p7 ")).toBe("P7");
  });
});

describe("isParticipantIdTaken", () => {
  it("detects an existing id", () => {
    expect(isParticipantIdTaken("P001", ["P001", "P002"])).toBe(true);
    expect(isParticipantIdTaken("P003", ["P001", "P002"])).toBe(false);
  });
});

describe("defaultConditionAfter", () => {
  it("defaults to cards for the very first participant", () => {
    expect(defaultConditionAfter([])).toBe("cards");
  });

  it("alternates relative to the most recently created participant", () => {
    expect(
      defaultConditionAfter([
        { condition: "cards", createdAt: "2026-01-01T00:00:00.000Z" },
      ]),
    ).toBe("sheet");

    expect(
      defaultConditionAfter([
        { condition: "cards", createdAt: "2026-01-01T00:00:00.000Z" },
        { condition: "sheet", createdAt: "2026-01-02T00:00:00.000Z" },
      ]),
    ).toBe("cards");
  });

  it("uses createdAt, not array order, to find the most recent participant", () => {
    expect(
      defaultConditionAfter([
        { condition: "sheet", createdAt: "2026-01-02T00:00:00.000Z" },
        { condition: "cards", createdAt: "2026-01-01T00:00:00.000Z" },
      ]),
    ).toBe("cards");
  });
});

describe("validateFullName", () => {
  it("rejects names shorter than 2 characters after trimming", () => {
    expect(validateFullName(" a ")).toMatch(/at least/);
  });

  it("rejects names longer than 80 characters", () => {
    expect(validateFullName("a".repeat(81))).toMatch(/at most/);
  });

  it("accepts a normal name", () => {
    expect(validateFullName("  Jane Doe  ")).toBeNull();
  });
});
