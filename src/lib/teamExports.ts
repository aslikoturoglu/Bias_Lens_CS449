import { toCsv, type CsvCell } from "../data/csv.ts";
import { cardResultsCsv, eventsCsv, lensResultsCsv } from "../data/studyCsv.ts";
import type { CloudParticipantRow, TeamData } from "../data/teamApi.ts";
import type {
  CardResult,
  Event,
  FormResponse,
  LensChallengeResult,
  Session,
  TestPoint,
  TestResponse,
} from "../data/types.ts";
import { inAppTests } from "./inAppTests.ts";
import { currentStage, type StudyStage } from "./studyProgress.ts";
import {
  rawTlx,
  scoreTest,
  susBlankCount,
  susScore,
  TLX_SCALES,
  type AnswerKeyItem,
  type TestScore,
} from "./studyScoring.ts";

const TEST_POINTS: TestPoint[] = ["pre", "post", "day7"];
const SUS_ITEMS = Array.from({ length: 10 }, (_, i) => `sus${i + 1}`);
const INFO_FIELDS = [
  "age", "gender", "genderText", "faculty", "year", "genAiUse", "biasTraining",
];

export interface TeamParticipant {
  row: CloudParticipantRow;
  stage: StudyStage;
  tests: TestResponse[];
  forms: FormResponse[];
  cards: CardResult[];
  lenses: LensChallengeResult[];
  events: Event[];
  scores: Partial<Record<TestPoint, TestScore>>;
}

/** Text typed by participants must not run as a formula when a file is opened
 * in a spreadsheet. */
function safeText(text: FormResponse["answers"][string] | undefined): CsvCell {
  return typeof text === "string" && /^[=+\-@\t]/.test(text) ? `'${text}` : text;
}

export function groupByParticipant(data: TeamData): TeamParticipant[] {
  const byParticipant = new Map<string, TeamData["records"]>();
  for (const record of data.records) {
    const list = byParticipant.get(record.participant_id);
    if (list) list.push(record);
    else byParticipant.set(record.participant_id, [record]);
  }
  return data.participants.map((row) => {
    const own = byParticipant.get(row.id) ?? [];
    const pick = <T>(kind: string, time: keyof T) =>
      own
        .filter((r) => r.kind === kind)
        .map((r) => r.data as T)
        .sort((a, b) => String(a[time]).localeCompare(String(b[time])));
    const tests = pick<TestResponse>("test_response", "completedAt");
    const forms = pick<FormResponse>("form_response", "completedAt");
    const scores: TeamParticipant["scores"] = {};
    for (const point of TEST_POINTS) {
      const score = scoreTest(tests, point, data.answerKey);
      if (score) scores[point] = score;
    }
    return {
      row,
      stage: currentStage({
        tests,
        forms,
        sessions: pick<Session>("session", "startedAt"),
      }),
      tests,
      forms,
      cards: pick<CardResult>("card_result", "completedAt"),
      lenses: pick<LensChallengeResult>("lens_result", "completedAt"),
      events: pick<Event>("event", "at"),
      scores,
    };
  });
}

const PERSON_HEADERS = ["participantId", "mode", "isDemo", "condition", "setOrder"];
function personCells({ row }: TeamParticipant): CsvCell[] {
  return [row.id, row.mode, row.is_demo, row.condition, row.set_order];
}

function participantsCsv(people: TeamParticipant[]): string {
  if (!inAppTests()) {
    return toCsv(
      [...PERSON_HEADERS, "status", "registeredAt"],
      people.map((p) => [...personCells(p), p.row.status, p.row.created_at]),
    );
  }
  return toCsv(
    [
      ...PERSON_HEADERS, "status", "stage", "registeredAt", "preTestAt",
      "postTestAt", "day7At", "daysFromPostToDay7", ...INFO_FIELDS,
      ...SUS_ITEMS, "susBlank", "susScore", ...TLX_SCALES, "rawTlx",
    ],
    people.map((p) => {
      const answers = (form: string) =>
        p.forms.find((f) => f.form === form)?.answers ?? {};
      const post = p.scores.post?.completedAt;
      const day7 = p.scores.day7?.completedAt;
      const sus = answers("sus");
      const tlx = answers("tlx");
      return [
        ...personCells(p), p.row.status, p.stage, p.row.created_at,
        p.scores.pre?.completedAt, post, day7,
        post && day7
          ? ((Date.parse(day7) - Date.parse(post)) / 86_400_000).toFixed(1)
          : null,
        ...INFO_FIELDS.map((f) => safeText(answers("info")[f])),
        ...SUS_ITEMS.map((i) => sus[i]), susBlankCount(sus), susScore(sus),
        ...TLX_SCALES.map((s) => tlx[s]), rawTlx(tlx),
      ];
    }),
  );
}

function testScoresCsv(people: TeamParticipant[]): string {
  return toCsv(
    [
      ...PERSON_HEADERS, "testPoint", "setId", "answered", "hits",
      "falseAlarms", "dPrime", "diagnosisCorrect", "sentenceHits",
      "sentenceTotal", "sentenceFalseAlarms", "totalTimeMs", "completedAt",
    ],
    people.flatMap((p) =>
      TEST_POINTS.flatMap((point) => {
        const s = p.scores[point];
        if (!s) return [];
        return [[
          ...personCells(p), point, s.setId, s.answered, s.hits,
          s.falseAlarms, s.dPrime?.toFixed(4), s.diagnosisCorrect,
          s.sentenceHits, s.sentenceTotal, s.sentenceFalseAlarms,
          s.totalTimeMs, s.completedAt,
        ]];
      }),
    ),
  );
}

function testAnswersCsv(people: TeamParticipant[], key: AnswerKeyItem[]): string {
  const keyById = new Map(key.map((k) => [k.item_id, k]));
  return toCsv(
    [
      "participantId", "condition", "testPoint", "setId", "itemId", "position",
      "hasProblem", "lensId", "markedSentences", "revisionText", "timeMs",
      "completedAt", "keyHasProblem", "keyLensId", "keySentences",
    ],
    people.flatMap((p) =>
      p.tests.map((t) => {
        const k = keyById.get(t.itemId);
        return [
          t.participantId, p.row.condition, t.testPoint, t.setId, t.itemId,
          t.position, t.hasProblem === null ? "skipped" : t.hasProblem,
          t.lensId, t.markedSentences.join(";"), safeText(t.revisionText),
          t.timeMs, t.completedAt, k?.has_problem, k?.lens_id,
          k?.problem_sentences.join(";"),
        ];
      }),
    ),
  );
}

/** Revision requests of biased texts only, in a fixed shuffled order and
 * without condition or test point, so the two raters stay blind. */
function revisionsForRatingCsv(people: TeamParticipant[], key: AnswerKeyItem[]): string {
  const biased = new Set(key.filter((k) => k.has_problem).map((k) => k.item_id));
  return toCsv(
    ["ratingId", "itemId", "revisionText", "C1", "C2", "C3", "C4"],
    people
      .flatMap((p) => p.tests)
      .filter((t) => biased.has(t.itemId) && t.revisionText !== "")
      // Record IDs are random, so sorting by them is a stable shuffle.
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((t) => [t.id, t.itemId, safeText(t.revisionText), "", "", "", ""]),
  );
}

export function teamCsvFiles(
  people: TeamParticipant[],
  key: AnswerKeyItem[],
): { name: string; content: () => string }[] {
  const files = [
    { name: "participants.csv", content: () => participantsCsv(people) },
    { name: "test_scores.csv", content: () => testScoresCsv(people) },
    { name: "test_answers.csv", content: () => testAnswersCsv(people, key) },
    { name: "revisions_for_rating.csv", content: () => revisionsForRatingCsv(people, key) },
    {
      name: "card_results.csv",
      content: () =>
        cardResultsCsv(
          people.flatMap((p) =>
            p.cards.map((c) => ({
              ...c,
              revisionText: String(safeText(c.revisionText) ?? ""),
            })),
          ),
        ),
    },
    { name: "lens_results.csv", content: () => lensResultsCsv(people.flatMap((p) => p.lenses)) },
    { name: "events.csv", content: () => eventsCsv(people.flatMap((p) => p.events)) },
  ];
  // With paper tests these three would always be empty.
  return inAppTests()
    ? files
    : files.filter(({ name }) => !/^(test_|revisions)/.test(name));
}
