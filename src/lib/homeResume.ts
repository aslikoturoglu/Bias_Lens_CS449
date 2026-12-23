import type { Participant } from "../data/types.ts";
import { STAGE_NAMES, type StudyStage } from "./studyProgress.ts";

/** Progress of a card participant in the home screen's list. */
export function resumeStatusLabel(
  participant: Pick<Participant, "isDemo">,
  scenariosDone: number,
  stage: StudyStage = "learn",
): string {
  // Demo participants skip the tests, so only their activity matters.
  if (stage !== "learn" && !participant.isDemo) return STAGE_NAMES[stage];
  return `Scenarios: ${scenariosDone}/8`;
}
