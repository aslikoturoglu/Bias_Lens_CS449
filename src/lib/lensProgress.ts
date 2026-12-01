export interface LensChallengeOutcome {
  lensId: string;
  correct: boolean;
  isRepeat: boolean;
}

export function isChallengeCorrect(
  chosenOptionId: string,
  correctOptionId: string,
): boolean {
  return chosenOptionId === correctOptionId;
}

export interface LensChallengeSummary {
  /** Distinct lenses attempted — repeats never add to this beyond 4. */
  completed: number;
  /** Distinct lenses whose first (non-repeat) attempt was correct. */
  correct: number;
}

/**
 * Only the first attempt at each lens counts, both for the completed count
 * and for correctness — repeats are recorded (see LensChallengeResult) but
 * never change the score or inflate the "x/4" counters.
 */
export function summarizeLensChallenges(
  results: LensChallengeOutcome[],
): LensChallengeSummary {
  const firstAttempts = results.filter((r) => !r.isRepeat);
  const completedLensIds = new Set(firstAttempts.map((r) => r.lensId));
  const correctLensIds = new Set(
    firstAttempts.filter((r) => r.correct).map((r) => r.lensId),
  );
  return { completed: completedLensIds.size, correct: correctLensIds.size };
}
