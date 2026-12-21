import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CloudParticipantRow, CloudRecordRow } from "../data/teamApi.ts";
import { groupByParticipant, teamCsvFiles } from "./teamExports.ts";

const person: CloudParticipantRow = {
  id: "P001",
  token: "secret-token",
  mode: "in_person",
  is_demo: false,
  condition: "cards",
  set_order: "A->B",
  consent: { informed: true, risksData: true, voluntary: true, adult: true, at: "" },
  status: "in_progress",
  created_at: "2026-12-19T09:00:00Z",
};

const answer = (testPoint: string, setId: string, completedAt: string): CloudRecordRow => ({
  id: crypto.randomUUID(),
  participant_id: "P001",
  kind: "test_response",
  data: {
    id: crypto.randomUUID(), participantId: "P001", testPoint, setId,
    itemId: `${setId}1`, position: 1, hasProblem: true, lensId: "L1",
    markedSentences: [1, 3], revisionText: "=HYPERLINK(\"x\")", timeMs: 5, completedAt,
  },
});

const key = [
  { item_id: "A1", set_id: "A", has_problem: true, lens_id: "L1", problem_sentences: [1, 3] },
];

function files(records: CloudRecordRow[]) {
  const people = groupByParticipant({
    participants: [person],
    records,
    answerKey: key,
    contacts: [{ participant_id: "P001", full_name: "Jane Doe" }],
  });
  return Object.fromEntries(
    teamCsvFiles(people, key).map((f) => [f.name, f.content()]),
  );
}

beforeEach(() => vi.stubEnv("VITE_IN_APP_TESTS", "1"));
afterEach(() => vi.unstubAllEnvs());

describe("team exports", () => {
  it("never puts a name in a file", () => {
    for (const content of Object.values(files([answer("pre", "A", "2026-12-19T10:00:00Z")]))) {
      expect(content).not.toContain("Jane");
    }
  });

  it("leaves out the test files when the tests are on paper", () => {
    vi.stubEnv("VITE_IN_APP_TESTS", "");
    expect(files([])["participants.csv"]).not.toMatch(/sus|preTest|stage/);
    expect(Object.keys(files([]))).toEqual([
      "participants.csv",
      "card_results.csv",
      "lens_results.csv",
      "events.csv",
    ]);
  });

  it("reports the real number of days between post-test and day 7", () => {
    const csv = files([
      answer("post", "B", "2026-12-19T10:00:00Z"),
      answer("day7", "C", "2026-12-27T22:00:00Z"),
    ])["participants.csv"];
    const [header, row] = csv.replace("\uFEFF", "").split("\r\n").map((l) => l.split(","));
    expect(row[header.indexOf("daysFromPostToDay7")]).toBe("8.5");
  });

  it("puts the key next to each raw answer and defuses formulas", () => {
    const csv = files([answer("pre", "A", "2026-12-19T10:00:00Z")])["test_answers.csv"];
    expect(csv).toContain("true,L1,1;3");
    expect(csv).toContain("'=HYPERLINK");
  });

  it("hides condition, test point and participant from the raters", () => {
    const csv = files([answer("pre", "A", "2026-12-19T10:00:00Z")])["revisions_for_rating.csv"];
    expect(csv).toContain("A1");
    expect(csv).not.toMatch(/P001|cards|pre|post/);
  });

  it("never exports the participant's secret link", () => {
    expect(JSON.stringify(files([answer("pre", "A", "2026-12-19T10:00:00Z")]))).not.toContain(
      "secret-token",
    );
  });
});
