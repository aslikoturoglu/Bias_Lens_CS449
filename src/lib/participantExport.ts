import { getLensChallenge } from "../content/lensChallenges.ts";
import { getLens, getScenario } from "../content/scenarios.ts";
import { LENS_COUNT, SCENARIO_COUNT } from "./cardProgress.ts";
import type { ParticipantSummary } from "./participantSummary.ts";
import type { XlsxCell, XlsxSheet } from "./xlsx.ts";

const DETAIL_HEADERS = [
  "ID", "Type", "Card", "Attempt", "Title", "Answer", "Correct answer",
  "Correct?", "Sentences marked", "Problem sentences", "Revision request",
  "Time (s)", "Finished at",
];

function seconds(ms: number): number {
  return Math.round(ms / 100) / 10;
}

function dateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB");
}

function sentenceList(numbers: number[]): string {
  return numbers.length > 0
    ? [...numbers].sort((a, b) => a - b).join(", ")
    : "None";
}

/** Numbers the answers to the same card: 1 for the first, 2 for a repeat. */
function attemptCounter(): (cardId: string) => number {
  const seen = new Map<string, number>();
  return (cardId) => {
    const attempt = (seen.get(cardId) ?? 0) + 1;
    seen.set(cardId, attempt);
    return attempt;
  };
}

function detailRows(summary: ParticipantSummary): XlsxCell[][] {
  const { participant, sessions, cardResults, lensResults } = summary;
  const { id } = participant;
  if (participant.condition === "sheet") {
    return sessions.flatMap((s, i) =>
      s.endedAt === null
        ? []
        : [[
            id, "Information sheet", null, i + 1, "Reading time", null, null,
            null, null, null, null,
            seconds(Date.parse(s.endedAt) - Date.parse(s.startedAt)),
            dateTime(s.endedAt),
          ]],
    );
  }
  const attempt = attemptCounter();
  return [
    ...cardResults.map((r) => {
      const scenario = getScenario(r.scenarioId);
      return [
        id, "Scenario card", r.scenarioId, attempt(r.scenarioId),
        scenario?.title, getLens(r.lensChosen)?.name ?? r.lensChosen,
        scenario && getLens(scenario.targetLens)?.name,
        r.lensCorrect ? "Yes" : "No", sentenceList(r.markedSentences),
        sentenceList(r.intendedSentences), r.revisionText.trim() || r.strategyText,
        seconds(r.totalMs), dateTime(r.completedAt),
      ];
    }),
    ...lensResults.map((r) => {
      const challenge = getLensChallenge(r.lensId);
      const optionText = (optionId: string | undefined) =>
        challenge?.options.find((o) => o.id === optionId)?.text;
      return [
        id, "Lens card", r.lensId, attempt(r.lensId), getLens(r.lensId)?.name,
        optionText(r.chosenOptionId) ?? r.chosenOptionId,
        optionText(challenge?.correctOptionId), r.correct ? "Yes" : "No",
        null, null, null, seconds(r.timeToAnswerMs), dateTime(r.completedAt),
      ];
    }),
  ];
}

/**
 * Everything the facilitator area knows, as two sheets: one row per
 * participant, and one row per answer. Names are only on the first sheet, and
 * left out completely when `names` is null.
 */
export function participantSheets(
  summaries: ParticipantSummary[],
  names: Map<string, string> | null,
): XlsxSheet[] {
  const people = summaries.map((s): XlsxCell[] => {
    const { id, condition, setOrder } = s.participant;
    const cards = condition === "cards";
    return [
      id,
      ...(names ? [names.get(id)] : []),
      cards ? "Cards" : "Sheet",
      setOrder,
      s.finished ? "Completed" : "In progress",
      cards ? `${s.scenarios.done}/${SCENARIO_COUNT}` : null,
      s.scenarios.done > 0 ? `${s.scenarios.correct}/${s.scenarios.done}` : null,
      cards ? `${s.lenses.done}/${LENS_COUNT} done, ${s.lenses.correct} correct` : null,
    ];
  });
  return [
    {
      name: "Participants",
      widths: [8, ...(names ? [28] : []), 11, 10, 13, 11, 11, 22],
      rows: [
        [
          "ID", ...(names ? ["Name"] : []), "Condition", "Set order", "Status",
          "Scenarios", "Accuracy", "Lens challenges",
        ],
        ...people,
      ],
    },
    {
      name: "Details",
      widths: [8, 17, 7, 9, 30, 40, 40, 10, 17, 18, 60, 10, 21],
      rows: [DETAIL_HEADERS, ...summaries.flatMap(detailRows)],
    },
  ];
}
