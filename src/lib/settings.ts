const FACILITATOR_CODE_KEY = "bl_facilitator_code";

/** Registration code for the online database, remembered on this phone. */
export function getFacilitatorCode(): string {
  if (typeof localStorage === "undefined") return "";
  return localStorage.getItem(FACILITATOR_CODE_KEY) ?? "";
}

export function setFacilitatorCode(code: string): void {
  localStorage.setItem(FACILITATOR_CODE_KEY, code.trim());
}
