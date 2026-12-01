const SOUND_MUTED_KEY = "bl_sound_muted";

/** Shared with the facilitator settings panel (Phase 6) via the same key. */
export function isSoundMuted(): boolean {
  if (typeof localStorage === "undefined") return false;
  return localStorage.getItem(SOUND_MUTED_KEY) === "1";
}

export function setSoundMuted(muted: boolean): void {
  localStorage.setItem(SOUND_MUTED_KEY, muted ? "1" : "0");
}
