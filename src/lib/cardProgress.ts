export const SCENARIO_COUNT = 8;
export const LENS_COUNT = 4;

/** A repeated card is saved again but is still the same card. */
export function distinctIds(ids: string[]): string[] {
  return [...new Set(ids)];
}

/** True once every scenario card and every lens card is done, in any order. */
export function allCardsDone(scenarioIds: string[], lensIds: string[]): boolean {
  return (
    distinctIds(scenarioIds).length >= SCENARIO_COUNT &&
    distinctIds(lensIds).length >= LENS_COUNT
  );
}
