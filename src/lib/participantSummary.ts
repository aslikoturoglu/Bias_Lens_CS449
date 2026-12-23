import type {
  CardResult,
  LensChallengeResult,
  Participant,
  ParticipantStatus,
  Session,
} from "../data/types.ts";
import type { ParticipantView } from "./teamView.ts";

export interface ParticipantSummary {
  participant: Participant;
  finished: boolean;
  sessions: Session[];
  /** Every saved answer, oldest first, repeats included. */
  cardResults: CardResult[];
  lensResults: LensChallengeResult[];
  scenarios: { done: number; correct: number };
  lenses: { done: number; correct: number };
}

/** The facilitator area only tells "still going" from "over", so a session
 * that was ended early counts as completed there. */
export function isFinished(status: ParticipantStatus): boolean {
  return status === "completed" || status === "ended_early";
}

/** Counts each card once, by its first answer. */
export function countCards(
  answers: { cardId: string; correct: boolean }[],
): { done: number; correct: number } {
  const first = new Map<string, boolean>();
  for (const { cardId, correct } of answers) {
    if (!first.has(cardId)) first.set(cardId, correct);
  }
  return {
    done: first.size,
    correct: [...first.values()].filter(Boolean).length,
  };
}

function ownRows<T extends { participantId: string }>(
  rows: T[],
  participantId: string,
  time: (row: T) => string,
): T[] {
  return rows
    .filter((row) => row.participantId === participantId)
    .sort((a, b) => time(a).localeCompare(time(b)));
}

/** One entry per participant, ordered by ID. */
export function summarizeParticipants(view: ParticipantView): ParticipantSummary[] {
  return [...view.participants]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((participant) => {
      const { id, status } = participant;
      const cardResults = ownRows(view.cardResults, id, (r) => r.completedAt);
      const lensResults = ownRows(view.lensResults, id, (r) => r.completedAt);
      return {
        participant,
        finished: isFinished(status),
        sessions: ownRows(view.sessions, id, (s) => s.startedAt),
        cardResults,
        lensResults,
        scenarios: countCards(
          cardResults.map((r) => ({ cardId: r.scenarioId, correct: r.lensCorrect })),
        ),
        lenses: countCards(
          lensResults.map((r) => ({ cardId: r.lensId, correct: r.correct })),
        ),
      };
    });
}
