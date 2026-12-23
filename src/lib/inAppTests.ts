import type { Participant } from "../data/types.ts";

/**
 * The tests and questionnaires are given on paper, so the app covers only
 * registration and the learning activity. A site built with
 * VITE_IN_APP_TESTS=1 runs them in the app instead (#/p/:pid/study).
 */
export function inAppTests(): boolean {
  return import.meta.env.VITE_IN_APP_TESTS === "1";
}

/** Demo participants show the activity only, so they never get the tests. */
export function hasInAppTests({ isDemo }: Pick<Participant, "isDemo">): boolean {
  return inAppTests() && !isDemo;
}

/** Where a participant starts, and continues after a break. */
export function participantPath(
  participant: Pick<Participant, "id" | "condition" | "isDemo">,
): string {
  const { id, condition } = participant;
  if (hasInAppTests(participant)) return `/p/${id}/study`;
  return condition === "cards" ? `/p/${id}/scan` : `/p/${id}/sheet`;
}
