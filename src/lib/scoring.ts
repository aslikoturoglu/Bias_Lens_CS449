export interface ScoreResult {
  hits: number;
  falseAlarms: number;
  misses: number;
}

/** Hits = marked ∩ intended, false alarms = marked \ intended, misses = intended \ marked. */
export function scoreMarking(
  marked: number[],
  intended: number[],
): ScoreResult {
  const markedSet = new Set(marked);
  const intendedSet = new Set(intended);

  let hits = 0;
  let falseAlarms = 0;
  for (const m of markedSet) {
    if (intendedSet.has(m)) hits += 1;
    else falseAlarms += 1;
  }

  let misses = 0;
  for (const i of intendedSet) {
    if (!markedSet.has(i)) misses += 1;
  }

  return { hits, falseAlarms, misses };
}

export function isLensCorrect(chosen: string, target: string): boolean {
  return chosen === target;
}
