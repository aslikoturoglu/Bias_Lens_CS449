import type { Participant } from "../data/types.ts";

const FACILITATOR_CODE_KEY = "bl_facilitator_code";

/** Registration code for the online database, remembered on this phone. */
export function getFacilitatorCode(): string {
  if (typeof localStorage === "undefined") return "";
  return localStorage.getItem(FACILITATOR_CODE_KEY) ?? "";
}

export function setFacilitatorCode(code: string): void {
  localStorage.setItem(FACILITATOR_CODE_KEY, code.trim());
}

const HIDDEN_FROM_HOME_KEY = "bl_hidden_from_home";

/** With the sign-up time, so an ID used again after a reset is not hidden. */
function homeKey({ id, createdAt }: Pick<Participant, "id" | "createdAt">): string {
  return `${id} ${createdAt}`;
}

function hiddenFromHome(): string[] {
  const saved = localStorage.getItem(HIDDEN_FROM_HOME_KEY);
  return saved ? (JSON.parse(saved) as string[]) : [];
}

export function isHiddenFromHome(
  participant: Pick<Participant, "id" | "createdAt">,
): boolean {
  return hiddenFromHome().includes(homeKey(participant));
}

/** Takes someone off this phone's home list. Their answers are not touched. */
export function hideFromHome(
  participant: Pick<Participant, "id" | "createdAt">,
): void {
  localStorage.setItem(
    HIDDEN_FROM_HOME_KEY,
    JSON.stringify([...hiddenFromHome(), homeKey(participant)]),
  );
}
