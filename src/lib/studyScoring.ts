import type { FormAnswer, TestPoint, TestResponse } from "../data/types.ts";
import { ITEMS_PER_TEST } from "./studyProgress.ts";

/** Scoring rules from docs/study/ANSWER_KEY.md and QUESTIONNAIRES.md. */

export interface AnswerKeyItem {
  item_id: string;
  set_id: string;
  has_problem: boolean;
  lens_id: string;
  problem_sentences: number[];
}

export interface TestScore {
  setId: string;
  answered: number;
  hits: number;
  falseAlarms: number;
  /** null unless all 8 texts were answered. */
  dPrime: number | null;
  /** Biased texts answered "Yes" with the right kind (0-5). */
  diagnosisCorrect: number;
  /** Correctly marked problem sentences / problem sentences in the key. */
  sentenceHits: number;
  sentenceTotal: number;
  sentenceFalseAlarms: number;
  totalTimeMs: number;
  completedAt: string;
}

/** Inverse of the standard normal CDF (Acklam's approximation, |error| < 1e-8
 * relative), the same function as NORM.S.INV in a spreadsheet. */
export function inverseNormal(p: number): number {
  if (!(p > 0 && p < 1)) throw new RangeError(`p must be in (0, 1), got ${p}`);
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p > 0.5) return -inverseNormal(1 - p);
  if (p < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  const q = p - 0.5;
  const r = q * q;
  return (
    ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
  );
}

/** d' with the log-linear correction (Hautus, 1995). */
export function dPrime(
  hits: number,
  falseAlarms: number,
  biased: number,
  clean: number,
): number {
  return (
    inverseNormal((hits + 0.5) / (biased + 1)) -
    inverseNormal((falseAlarms + 0.5) / (clean + 1))
  );
}

/** Scores one test of one participant; null if it was never started. */
export function scoreTest(
  responses: TestResponse[],
  testPoint: TestPoint,
  key: AnswerKeyItem[],
): TestScore | null {
  // If a text was somehow answered twice, the first answer counts.
  const byItem = new Map<string, TestResponse>();
  for (const r of responses
    .filter((r) => r.testPoint === testPoint)
    .sort((a, b) => a.completedAt.localeCompare(b.completedAt))) {
    if (!byItem.has(r.itemId)) byItem.set(r.itemId, r);
  }
  const answers = [...byItem.values()];
  if (answers.length === 0) return null;

  const { setId } = answers[0];
  const items = key.filter((k) => k.set_id === setId);
  const score: TestScore = {
    setId,
    answered: answers.filter((a) => a.hasProblem !== null).length,
    hits: 0,
    falseAlarms: 0,
    dPrime: null,
    diagnosisCorrect: 0,
    sentenceHits: 0,
    sentenceTotal: 0,
    sentenceFalseAlarms: 0,
    totalTimeMs: answers.reduce((sum, a) => sum + a.timeMs, 0),
    completedAt: answers.map((a) => a.completedAt).sort()[answers.length - 1],
  };
  for (const item of items) {
    const answer = byItem.get(item.item_id);
    const marked = answer?.markedSentences ?? [];
    if (item.has_problem) {
      score.sentenceTotal += item.problem_sentences.length;
      score.sentenceHits += marked.filter((n) => item.problem_sentences.includes(n)).length;
      score.sentenceFalseAlarms += marked.filter((n) => !item.problem_sentences.includes(n)).length;
      if (answer?.hasProblem) {
        score.hits += 1;
        if (answer.lensId === item.lens_id) score.diagnosisCorrect += 1;
      }
    } else if (answer?.hasProblem) {
      score.falseAlarms += 1;
    }
  }
  if (score.answered === ITEMS_PER_TEST && items.length === ITEMS_PER_TEST) {
    const biased = items.filter((i) => i.has_problem).length;
    score.dPrime = dPrime(
      score.hits,
      score.falseAlarms,
      biased,
      items.length - biased,
    );
  }
  return score;
}

const SUS_ITEMS = Array.from({ length: 10 }, (_, i) => `sus${i + 1}`);

export function susBlankCount(answers: Record<string, FormAnswer>): number {
  return SUS_ITEMS.filter((item) => typeof answers[item] !== "number").length;
}

/** SUS 0-100. A blank item counts as 3 (see the scoring sheet); null if the
 * whole questionnaire is blank. */
export function susScore(answers: Record<string, FormAnswer>): number | null {
  if (susBlankCount(answers) === SUS_ITEMS.length) return null;
  const sum = SUS_ITEMS.reduce((total, item, index) => {
    const answer = answers[item];
    const value = typeof answer === "number" ? answer : 3;
    return total + (index % 2 === 0 ? value - 1 : 5 - value);
  }, 0);
  return sum * 2.5;
}

export const TLX_SCALES = [
  "mental",
  "physical",
  "temporal",
  "performance",
  "effort",
  "frustration",
] as const;

/** Raw TLX 0-100, or null if any of the six scales is blank. */
export function rawTlx(answers: Record<string, FormAnswer>): number | null {
  const values = TLX_SCALES.map((scale) => answers[scale]);
  if (!values.every((v) => typeof v === "number")) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}
