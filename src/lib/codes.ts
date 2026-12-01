export type CardKind = "scenario" | "lens";

export type ParsedCode =
  | { kind: "scenario"; id: string }
  | { kind: "lens"; id: string }
  | { kind: "invalid" };

const SCENARIO_RE = /^(?:BL[-\s]?)?S(\d{1,2})$/i;
const LENS_RE = /^(?:BL[-\s]?)?L(\d)$/i;
const BARE_NUMBER_RE = /^\d{1,2}$/;

/**
 * Parses a raw QR decode or manual-entry string into a scenario/lens code.
 * Accepts the exact printed format (BL-S01, BL-L1), case/whitespace variants
 * (bl s01, bl-l2), the short form (S01, L1, s1), and — when a bareNumberContext
 * is given — a bare number (1 -> S01 in scenario context, 1 -> L1 in lens context).
 */
export function parseCardCode(
  raw: string,
  bareNumberContext?: CardKind,
): ParsedCode {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return { kind: "invalid" };

  const scenarioMatch = SCENARIO_RE.exec(cleaned);
  if (scenarioMatch) {
    const n = Number(scenarioMatch[1]);
    if (n >= 1 && n <= 8) return { kind: "scenario", id: `S${String(n).padStart(2, "0")}` };
    return { kind: "invalid" };
  }

  const lensMatch = LENS_RE.exec(cleaned);
  if (lensMatch) {
    const n = Number(lensMatch[1]);
    if (n >= 1 && n <= 4) return { kind: "lens", id: `L${n}` };
    return { kind: "invalid" };
  }

  if (bareNumberContext && BARE_NUMBER_RE.test(cleaned)) {
    const n = Number(cleaned);
    if (bareNumberContext === "scenario" && n >= 1 && n <= 8) {
      return { kind: "scenario", id: `S${String(n).padStart(2, "0")}` };
    }
    if (bareNumberContext === "lens" && n >= 1 && n <= 4) {
      return { kind: "lens", id: `L${n}` };
    }
  }

  return { kind: "invalid" };
}
