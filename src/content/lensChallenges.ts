import raw from "../../content/lens_challenges.json";

export interface LensChallengeOption {
  id: string;
  category: string;
  text: string;
  explanation: string;
}

export interface LensChallenge {
  lensId: string;
  qr: string;
  question: string;
  correctOptionId: string;
  options: LensChallengeOption[];
}

interface LensChallengesContent {
  schemaVersion: number;
  source: string;
  notes: string;
  challenges: LensChallenge[];
}

const content = raw as LensChallengesContent;

export const lensChallenges: LensChallenge[] = content.challenges;

export function getLensChallenge(lensId: string): LensChallenge | undefined {
  return lensChallenges.find((c) => c.lensId === lensId);
}
