import type { Participant } from "../data/types.ts";

/**
 * The tests and questionnaires are given on paper, so the app covers only
 * registration and the learning activity. A site built with
 * VITE_IN_APP_TESTS=1 runs them in the app instead (#/p/:pid/study).
 */
export function inAppTests(): boolean {
  return import.meta.env.VITE_IN_APP_TESTS === "1";
}

/** Where a participant starts, and continues after a break. */
export function participantPath({
  id,
  condition,
  isDemo,
}: Pick<Participant, "id" | "condition" | "isDemo">): string {
  if (inAppTests() && !isDemo) return `/p/${id}/study`;
  return condition === "cards" ? `/p/${id}/scan` : `/p/${id}/sheet`;
}
