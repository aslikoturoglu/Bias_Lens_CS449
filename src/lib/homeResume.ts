import type { Participant, Session } from "../data/types.ts";
import { sheetMinutesLeft } from "./sheetProgress.ts";
import { STAGE_NAMES, type StudyStage } from "./studyProgress.ts";

export function resumeStatusLabel(
  participant: Participant,
  cardResultsCount: number,
  openSession: Session | undefined,
  now: number = Date.now(),
  stage: StudyStage = "learn",
): string {
  // Demo participants skip the tests, so only their activity matters.
  if (stage !== "learn" && !participant.isDemo) return STAGE_NAMES[stage];
  if (participant.condition === "cards") {
    return `Scenarios: ${cardResultsCount}/8`;
  }
  if (participant.status === "completed") {
    return "Information sheet: done";
  }
  if (openSession) {
    const minutes = sheetMinutesLeft(openSession.startedAt, now);
    return `Information sheet: ${minutes} min left`;
  }
  return "Information sheet: not started";
}
