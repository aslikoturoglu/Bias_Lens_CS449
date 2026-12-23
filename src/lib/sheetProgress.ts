export const SHEET_READING_SECONDS = 10 * 60;

/** Counted from the saved start time, so leaving the page or locking the
 * phone never gives extra reading time. */
export function sheetSecondsLeft(startedAt: string, now: number = Date.now()): number {
  const elapsedSeconds = (now - new Date(startedAt).getTime()) / 1000;
  const remaining = SHEET_READING_SECONDS - Math.round(elapsedSeconds);
  return Math.min(SHEET_READING_SECONDS, Math.max(0, remaining));
}

export function sheetMinutesLeft(startedAt: string, now: number = Date.now()): number {
  return Math.ceil(sheetSecondsLeft(startedAt, now) / 60);
}
