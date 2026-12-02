export const SHEET_READING_SECONDS = 10 * 60;

export function sheetMinutesLeft(startedAt: string, now: number = Date.now()): number {
  const elapsedSeconds = (now - new Date(startedAt).getTime()) / 1000;
  const remaining = Math.max(0, SHEET_READING_SECONDS - elapsedSeconds);
  return Math.ceil(remaining / 60);
}
