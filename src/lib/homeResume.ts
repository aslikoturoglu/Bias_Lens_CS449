import type { Participant, Session } from "../data/types.ts";
import { sheetMinutesLeft } from "./sheetProgress.ts";

export function resumeStatusLabel(
  participant: Participant,
  cardResultsCount: number,
  openSession: Session | undefined,
  now: number = Date.now(),
): string {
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
