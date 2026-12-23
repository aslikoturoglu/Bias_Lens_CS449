import { describe, expect, it } from "vitest";
import {
  currentStage,
  followUpIsOpen,
  setForTestPoint,
  type StudyRecords,
} from "./studyProgress.ts";

const test8 = (testPoint: "pre" | "post", n = 8) =>
  Array.from({ length: n }, (_, i) => ({ testPoint, itemId: `A${i + 1}` }));

describe("currentStage", () => {
  it("walks through the session in order", () => {
    const r: StudyRecords = { forms: [], tests: [], sessions: [] };
    expect(currentStage(r)).toBe("info");
    r.forms.push({ form: "info" });
    expect(currentStage(r)).toBe("pre");
    r.tests.push(...test8("pre", 7));
    expect(currentStage(r)).toBe("pre");
    r.tests.push({ testPoint: "pre", itemId: "A8" });
    expect(currentStage(r)).toBe("learn");
    r.sessions.push({ endedAt: null, endedEarly: false });
    expect(currentStage(r)).toBe("learn");
    r.sessions[0] = { endedAt: "2026-12-19T10:00:00Z", endedEarly: false };
    expect(currentStage(r)).toBe("post");
    r.tests.push(...test8("post"));
    expect(currentStage(r)).toBe("sus");
    r.forms.push({ form: "sus" });
    expect(currentStage(r)).toBe("tlx");
    r.forms.push({ form: "tlx" });
    expect(currentStage(r)).toBe("done");
  });

  it("does not count the same text twice", () => {
    const tests = Array.from({ length: 8 }, () => ({
      testPoint: "pre" as const,
      itemId: "A1",
    }));
    expect(currentStage({ forms: [{ form: "info" }], tests, sessions: [] })).toBe("pre");
  });

  it("never offers the first test after the activity was already done", () => {
    const sessions = [{ endedAt: "2026-12-21T10:00:00Z", endedEarly: false }];
    expect(currentStage({ forms: [], tests: [], sessions })).toBe("untested");
    expect(
      currentStage({ forms: [{ form: "info" }], tests: test8("pre", 3), sessions }),
    ).toBe("untested");
  });

  it("does not treat an abandoned activity as finished", () => {
    expect(
      currentStage({
        forms: [{ form: "info" }],
        tests: test8("pre"),
        sessions: [{ endedAt: "2026-12-19T10:00:00Z", endedEarly: true }],
      }),
    ).toBe("learn");
  });
});

describe("setForTestPoint", () => {
  it("follows the counterbalancing table", () => {
    expect(setForTestPoint("A->B", "pre")).toBe("A");
    expect(setForTestPoint("A->B", "post")).toBe("B");
    expect(setForTestPoint("B->A", "pre")).toBe("B");
    expect(setForTestPoint("B->A", "post")).toBe("A");
    expect(setForTestPoint("A->B", "day7")).toBe("C");
    expect(setForTestPoint("B->A", "day7")).toBe("C");
  });
});

describe("followUpIsOpen", () => {
  it("stays closed until day 6", () => {
    const post = "2026-12-19T10:00:00Z";
    expect(followUpIsOpen(post, Date.parse("2026-12-20T10:00:00Z"))).toBe(false);
    expect(followUpIsOpen(post, Date.parse("2026-12-25T10:00:00Z"))).toBe(true);
  });
});
