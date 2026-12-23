import { describe, expect, it } from "vitest";
import type { CardResult, LensChallengeResult, Participant, Session } from "../data/types.ts";
import { participantSheets } from "./participantExport.ts";
import { summarizeParticipants } from "./participantSummary.ts";

const base = { schemaVersion: 1 as const, createdAt: "", updatedAt: "", syncedAt: null };

function person(id: string, overrides: Partial<Participant> = {}): Participant {
  return {
    ...base, id, condition: "cards", setOrder: "A->B", isDemo: false, deviceId: "d",
    status: "completed",
    consent: { informed: true, risksData: true, voluntary: true, adult: true, at: "" },
    ...overrides,
  };
}

function card(scenarioId: string, lensCorrect: boolean, minute: number): CardResult {
  return {
    ...base, id: `c${minute}`, participantId: "P001", sessionId: "s1", scenarioId,
    lensChosen: lensCorrect ? "L1" : "L4", lensCorrect, scenarioInputMethod: "manual",
    lensInputMethod: "manual", markedSentences: [4, 1], intendedSentences: [1, 2, 4],
    hits: 2, falseAlarms: 0, misses: 1, revisionText: "=1+1 & <b>", strategyText: null,
    strategyQuality: null, stepTimesMs: {}, totalMs: 12_340,
    completedAt: `2026-12-21T10:0${minute}:00.000Z`,
  };
}

function lens(lensId: string, correct: boolean, minute: number): LensChallengeResult {
  return {
    ...base, id: `l${minute}`, participantId: "P001", sessionId: "s1", lensId,
    optionOrder: [], chosenOptionId: `${lensId}-a`, chosenCategory: lensId, correct,
    timeToAnswerMs: 5000, inputMethod: "manual", isRepeat: false,
    completedAt: `2026-12-21T10:1${minute}:00.000Z`,
  };
}

const sheetSession: Session = {
  ...base, id: "s2", participantId: "P002", startedAt: "2026-12-21T11:00:00.000Z",
  endedAt: "2026-12-21T11:04:30.000Z", endedEarly: false, condition: "sheet",
};

const view = {
  participants: [
    person("P003", { status: "registered" }),
    person("P002", { condition: "sheet", status: "ended_early" }),
    person("P001"),
  ],
  sessions: [sheetSession],
  // S01 again later, and right this time: only the first answer counts.
  cardResults: [card("S01", true, 5), card("S02", true, 2), card("S01", false, 1)],
  lensResults: [lens("L1", true, 1), lens("L2", false, 2), lens("L2", true, 3)],
};

describe("summarizeParticipants", () => {
  const summaries = summarizeParticipants(view);

  it("gives one row per participant, ordered by ID", () => {
    expect(summaries.map((s) => s.participant.id)).toEqual(["P001", "P002", "P003"]);
  });

  it("counts a repeated card once, by its first answer", () => {
    expect(summaries[0].scenarios).toEqual({ done: 2, correct: 1 });
    expect(summaries[0].lenses).toEqual({ done: 2, correct: 1 });
  });

  it("treats a session that ended early as finished", () => {
    expect(summaries.map((s) => s.finished)).toEqual([true, true, false]);
  });
});

describe("participantSheets", () => {
  const names = new Map([["P001", "Jane Doe"]]);
  const [people, details] = participantSheets(summarizeParticipants(view), names);

  it("lists the same columns as the facilitator table", () => {
    expect(people.rows).toEqual([
      ["ID", "Name", "Condition", "Set order", "Status", "Scenarios", "Accuracy", "Lens challenges"],
      ["P001", "Jane Doe", "Cards", "A->B", "Completed", "2/8", "1/2", "2/4 done, 1 correct"],
      ["P002", undefined, "Sheet", "A->B", "Completed", null, null, null],
      ["P003", undefined, "Cards", "A->B", "In progress", "0/8", null, "0/4 done, 0 correct"],
    ]);
  });

  it("keeps every answer, repeats included, and the reading time", () => {
    expect(details.rows.slice(1).map((r) => [r[0], r[2], r[3], r[7], r[11]])).toEqual([
      ["P001", "S01", 1, "No", 12.3],
      ["P001", "S02", 1, "Yes", 12.3],
      ["P001", "S01", 2, "Yes", 12.3],
      ["P001", "L1", 1, "Yes", 5],
      ["P001", "L2", 1, "No", 5],
      ["P001", "L2", 2, "Yes", 5],
      ["P002", null, 1, null, 270],
    ]);
    expect(details.rows[1][8]).toBe("1, 4");
  });

  it("has names on the first sheet only, and none when they are hidden", () => {
    expect(JSON.stringify(details)).not.toContain("Jane");
    const hidden = participantSheets(summarizeParticipants(view), null);
    expect(JSON.stringify(hidden)).not.toMatch(/Jane|"Name"/);
  });
});
