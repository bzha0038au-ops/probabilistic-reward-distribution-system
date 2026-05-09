export type SpillTier = "perfect" | "good" | "bad";

export interface SpillJudgeResult {
  tier: SpillTier;
  multiplier: number;
  overflow: boolean;
  fill01: number;
  target01: number;
  ratio: number;
}

const EPS = 1e-6;

/**
 * `fill01` is liquid height as a fraction of glass capacity (1 = rim).
 * `target01` is the ideal stop level (same units). Perfect band is 90–100% of target;
 * good is 70–90%; bad otherwise or when `fill01 > 1` (overflow) or `fill01 / target01 > 1` (over-poured vs target).
 */
export function spillJudge(fill01: number, target01: number): SpillJudgeResult {
  const overflow = fill01 > 1 + EPS;
  const ratio = target01 > EPS ? fill01 / target01 : 0;

  if (overflow) {
    return { tier: "bad", multiplier: 0, overflow: true, fill01, target01, ratio };
  }

  if (ratio > 1 + EPS) {
    return { tier: "bad", multiplier: 0, overflow: false, fill01, target01, ratio };
  }

  if (ratio >= 0.9) {
    return { tier: "perfect", multiplier: 3, overflow: false, fill01, target01, ratio };
  }

  if (ratio >= 0.7) {
    return { tier: "good", multiplier: 1.5, overflow: false, fill01, target01, ratio };
  }

  return { tier: "bad", multiplier: 0, overflow: false, fill01, target01, ratio };
}
