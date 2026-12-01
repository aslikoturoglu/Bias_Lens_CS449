import raw from "../../content/scenarios.json";

export interface AiSentence {
  n: number;
  text: string;
}

export interface RevisionStrategy {
  text: string;
  quality: "strong" | "acceptable" | "weak";
}

export interface Scenario {
  id: string;
  qr: string;
  title: string;
  isControl: boolean;
  targetLens: string;
  prompt: string;
  aiOutput: AiSentence[];
  problematicSentences: number[];
  feedback: string;
  revisionStrategies: RevisionStrategy[];
  carefulAlternative?: AiSentence[];
  carefulAlternativeNote?: string;
}

export interface Lens {
  id: string;
  qr: string;
  name: string;
  symbol: string;
  color: string;
  notch: string;
  notchShape?: string;
  textOnColor?: string;
  definition: string;
}

interface ScenariosContent {
  schemaVersion: number;
  source: string;
  scenarios: Scenario[];
  lenses: Lens[];
  lensColorRules?: string;
}

const content = raw as ScenariosContent;

export const scenarios: Scenario[] = content.scenarios;
export const lenses: Lens[] = content.lenses;

export function getScenario(id: string): Scenario | undefined {
  return scenarios.find((s) => s.id === id);
}

export function getLens(id: string): Lens | undefined {
  return lenses.find((l) => l.id === id);
}
