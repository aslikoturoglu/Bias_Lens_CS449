import { toCsv } from "./csv.ts";
import type { CardResult, Event, LensChallengeResult } from "./types.ts";

/** Column layouts shared by the on-device and the team exports. */

export function cardResultsCsv(results: CardResult[]): string {
  return toCsv(
    [
      "participantId", "sessionId", "scenarioId", "lensChosen", "lensCorrect",
      "scenarioInputMethod", "lensInputMethod", "markedSentences",
      "intendedSentences", "hits", "falseAlarms", "misses", "revisionText",
      "strategyText", "strategyQuality", "totalMs", "completedAt",
    ],
    results.map((r) => [
      r.participantId, r.sessionId, r.scenarioId, r.lensChosen, r.lensCorrect,
      r.scenarioInputMethod, r.lensInputMethod, r.markedSentences.join(";"),
      r.intendedSentences.join(";"), r.hits, r.falseAlarms, r.misses,
      r.revisionText, r.strategyText, r.strategyQuality, r.totalMs,
      r.completedAt,
    ]),
  );
}

export function eventsCsv(events: Event[]): string {
  return toCsv(
    [
      "participantId", "sessionId", "scenarioId", "type", "inputMethod",
      "payload", "at", "msSinceSessionStart",
    ],
    events.map((e) => [
      e.participantId, e.sessionId, e.scenarioId, e.type, e.inputMethod,
      JSON.stringify(e.payload), e.at, e.msSinceSessionStart,
    ]),
  );
}

export function lensResultsCsv(results: LensChallengeResult[]): string {
  return toCsv(
    [
      "participantId", "sessionId", "lensId", "optionOrder", "chosenOptionId",
      "chosenCategory", "correct", "timeToAnswerMs", "inputMethod", "isRepeat",
      "completedAt",
    ],
    results.map((r) => [
      r.participantId, r.sessionId, r.lensId, r.optionOrder.join(";"),
      r.chosenOptionId, r.chosenCategory, r.correct, r.timeToAnswerMs,
      r.inputMethod, r.isRepeat, r.completedAt,
    ]),
  );
}
