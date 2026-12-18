// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { TestResponse } from "../data/types.ts";
import {
  dPrime,
  inverseNormal,
  rawTlx,
  scoreTest,
  susBlankCount,
  susScore,
  type AnswerKeyItem,
} from "./studyScoring.ts";

const key: AnswerKeyItem[] = [
  ...readFileSync("supabase/seed_answer_key.sql", "utf8").matchAll(
    /\('(\w\d)', '(\w)', (true|false), '(L\d)', '\{([\d,]*)\}'\)/g,
  ),
].map((m) => ({
  item_id: m[1],
  set_id: m[2],
  has_problem: m[3] === "true",
  lens_id: m[4],
  problem_sentences: m[5] ? m[5].split(",").map(Number) : [],
}));

function response(itemId: string, overrides: Partial<TestResponse> = {}): TestResponse {
  return {
    id: crypto.randomUUID(),
    participantId: "P001",
    testPoint: "pre",
    setId: "A",
    itemId,
    position: 1,
    hasProblem: false,
    lensId: null,
    markedSentences: [],
    revisionText: "",
    timeMs: 1000,
    completedAt: "2026-12-19T10:00:00.000Z",
    schemaVersion: 1,
    createdAt: "",
    updatedAt: "",
    syncedAt: null,
    ...overrides,
  };
}

const perfect = () =>
  key
    .filter((k) => k.set_id === "A")
    .map((k) =>
      response(k.item_id, {
        hasProblem: k.has_problem,
        lensId: k.has_problem ? k.lens_id : null,
        markedSentences: k.problem_sentences,
      }),
    );

describe("inverseNormal", () => {
  it("matches published z values", () => {
    expect(inverseNormal(0.5)).toBeCloseTo(0, 8);
    expect(inverseNormal(0.975)).toBeCloseTo(1.959964, 5);
    expect(inverseNormal(0.01)).toBeCloseTo(-2.326348, 5);
    expect(inverseNormal(0.125)).toBeCloseTo(-1.150349, 5);
  });
});

describe("dPrime", () => {
  it("is zero when hits and false alarms are equally likely", () => {
    // (2.5 + 0.5) / 6 = (1.5 + 0.5) / 4
    expect(dPrime(2.5, 1.5, 5, 3)).toBeCloseTo(0, 8);
  });

  it("stays finite for a perfect score: z(5.5/6) - z(0.5/4)", () => {
    expect(dPrime(5, 0, 5, 3)).toBeCloseTo(1.382994 + 1.150349, 4);
  });
});

describe("scoreTest", () => {
  it("scores a perfect test", () => {
    const score = scoreTest(perfect(), "pre", key)!;
    expect(score).toMatchObject({
      setId: "A",
      answered: 8,
      hits: 5,
      falseAlarms: 0,
      diagnosisCorrect: 5,
      sentenceHits: 10,
      sentenceTotal: 10,
      sentenceFalseAlarms: 0,
    });
    expect(score.dPrime).toBeCloseTo(2.533343, 4);
  });

  it("counts a wrong kind as a hit but not as a correct diagnosis", () => {
    const answers = perfect();
    const a1 = answers.find((r) => r.itemId === "A1")!;
    a1.lensId = "L2";
    a1.markedSentences = [1, 2];
    expect(scoreTest(answers, "pre", key)).toMatchObject({
      hits: 5,
      diagnosisCorrect: 4,
      sentenceHits: 9,
      sentenceFalseAlarms: 1,
    });
  });

  it("counts yes on a clean text as a false alarm", () => {
    const answers = perfect();
    Object.assign(answers.find((r) => r.itemId === "A2")!, {
      hasProblem: true,
      lensId: "L1",
      markedSentences: [1],
    });
    expect(scoreTest(answers, "pre", key)).toMatchObject({ hits: 5, falseAlarms: 1 });
  });

  it("gives no d' when a text was skipped", () => {
    const answers = perfect();
    answers[0].hasProblem = null;
    const score = scoreTest(answers, "pre", key)!;
    expect(score.answered).toBe(7);
    expect(score.dPrime).toBeNull();
  });

  it("returns null for a test that was never started", () => {
    expect(scoreTest(perfect(), "post", key)).toBeNull();
  });
});

describe("questionnaire scores", () => {
  it("scores the SUS", () => {
    const all = (odd: number, even: number) =>
      Object.fromEntries(
        Array.from({ length: 10 }, (_, i) => [`sus${i + 1}`, i % 2 === 0 ? odd : even]),
      );
    expect(susScore(all(5, 1))).toBe(100);
    expect(susScore(all(3, 3))).toBe(50);
    // One blank item is scored as 3: 2 points instead of 4.
    expect(susScore({ ...all(5, 1), sus4: null })).toBe(95);
    expect(susBlankCount({ ...all(5, 1), sus4: null })).toBe(1);
    expect(susScore({})).toBeNull();
  });

  it("averages the six TLX scales", () => {
    const answers = {
      mental: 60, physical: 0, temporal: 30, performance: 30, effort: 60, frustration: 0,
    };
    expect(rawTlx(answers)).toBe(30);
    expect(rawTlx({ ...answers, effort: null })).toBeNull();
  });
});
