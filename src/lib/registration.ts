import type { Condition, Participant, SetOrder } from "../data/types.ts";

const PARTICIPANT_ID_PATTERN = /^P(\d{3})$/;

export function formatParticipantId(n: number): string {
  return `P${String(n).padStart(3, "0")}`;
}

/** Returns the numeric part of a participant id, or null if malformed. */
export function parseParticipantId(id: string): number | null {
  const match = PARTICIPANT_ID_PATTERN.exec(id.trim());
  if (!match) return null;
  return Number(match[1]);
}

export function isValidParticipantIdFormat(id: string): boolean {
  return parseParticipantId(id) !== null;
}

/** Trims and uppercases facilitator input before format validation. */
export function normalizeParticipantIdInput(raw: string): string {
  return raw.trim().toUpperCase();
}

/** Odd participant numbers see set A→B first, even numbers see B→A first. */
export function setOrderForParticipantId(id: string): SetOrder | null {
  const n = parseParticipantId(id);
  if (n === null) return null;
  return n % 2 === 1 ? "A->B" : "B->A";
}

/**
 * Lowest unused participant number. Deleting a participant frees their
 * number back up for reassignment instead of leaving a permanent gap.
 */
export function nextParticipantNumber(existingIds: string[]): number {
  const numbers = new Set(
    existingIds
      .map(parseParticipantId)
      .filter((n): n is number => n !== null),
  );
  let candidate = 1;
  while (numbers.has(candidate)) candidate += 1;
  return candidate;
}

export function isParticipantIdTaken(
  id: string,
  existingIds: string[],
): boolean {
  return existingIds.includes(id);
}

/** Alternates condition based on the most recently registered participant. */
export function defaultConditionAfter(
  participants: Pick<Participant, "condition" | "createdAt">[],
): Condition {
  if (participants.length === 0) return "cards";
  const last = participants.reduce((a, b) =>
    a.createdAt > b.createdAt ? a : b,
  );
  return last.condition === "cards" ? "sheet" : "cards";
}

export function validateFullName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 2) return "Name must be at least 2 characters.";
  if (trimmed.length > 80) return "Name must be at most 80 characters.";
  return null;
}
