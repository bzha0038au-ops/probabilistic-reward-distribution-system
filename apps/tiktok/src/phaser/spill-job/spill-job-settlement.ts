import type { SpillJobRoundResult } from "../../app-types";
import type { SpillJudgeResult } from "./spill-job-scoring";

/**
 * Maps physics judgment + base stake to the gambling-style payout envelope.
 * Perfect / good use `Math.round(base * mult)`; bad (incl. spill) pays 0 with multiplier 0.
 */
export function buildSpillJobRoundResult(judge: SpillJudgeResult, baseReward: number): SpillJobRoundResult {
  const base = Math.max(0, Math.floor(baseReward));

  if (judge.tier === "bad" || judge.overflow) {
    return { result: "bad", multiplier: 0, finalReward: 0 };
  }

  if (judge.tier === "perfect") {
    const multiplier = 3;
    return {
      result: "perfect",
      multiplier,
      finalReward: Math.round(base * multiplier),
    };
  }

  const multiplier = 1.5;
  return {
    result: "good",
    multiplier,
    finalReward: Math.round(base * multiplier),
  };
}
