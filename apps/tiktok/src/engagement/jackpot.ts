/** &lt;1% engagement mega-jackpot (independent of slot tier "jackpot") */
export const ENGAGEMENT_JACKPOT_RATE = 0.008;

export const ENGAGEMENT_JACKPOT_MULT_MIN = 10;
export const ENGAGEMENT_JACKPOT_MULT_MAX = 50;

export interface EngagementJackpotRoll {
  hit: boolean;
  multiplier: number;
}

function intBetween(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function rollEngagementJackpot(rng: () => number): EngagementJackpotRoll {
  if (rng() < ENGAGEMENT_JACKPOT_RATE) {
    return {
      hit: true,
      multiplier: intBetween(rng, ENGAGEMENT_JACKPOT_MULT_MIN, ENGAGEMENT_JACKPOT_MULT_MAX),
    };
  }
  return { hit: false, multiplier: 1 };
}

/** Reward after jackpot: `max(1, baseReward) * mult` floored */
export function engagementJackpotReward(baseReward: number, jackpotMult: number): number {
  const base = Math.max(1, Math.floor(baseReward));
  return Math.floor(base * jackpotMult);
}
