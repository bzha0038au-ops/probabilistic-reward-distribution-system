/** Chance to offer high stakes when last hand was not a loss */
export const HIGH_STAKES_WHIM_RATE = 0.06;

/** Weight 2x vs 3x when high stakes triggers */
export const HIGH_STAKES_WEIGHT_2X = 0.6;

export function rollBlackjackPayoutMultiplier(
  prevRoundNetGain: number,
  rng: () => number,
  options?: { luckNudge?: number | null },
): 1 | 2 | 3 {
  const afterLoss = prevRoundNetGain < 0;
  const nudge = options?.luckNudge;
  let whimThreshold = HIGH_STAKES_WHIM_RATE;
  if (typeof nudge === "number" && nudge !== 0 && !afterLoss) {
    whimThreshold = Math.min(0.42, Math.max(0.015, HIGH_STAKES_WHIM_RATE + nudge * 0.32));
  }
  if (!afterLoss && rng() >= whimThreshold) {
    return 1;
  }
  return rng() < HIGH_STAKES_WEIGHT_2X ? 2 : 3;
}

export function scaleBlackjackWinCredit(chips: number, multiplier: number): number {
  if (multiplier <= 1 || chips <= 0) {
    return chips;
  }
  return Math.floor(chips * multiplier);
}
