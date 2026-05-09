/**
 * Simple risky job rolls: accept → success (full reward), fail (0), optional partial (small slice).
 * Pass `random` for deterministic replay/tests (same sequence as live `Math.random()` consumption).
 */

export interface RiskyJobEvent {
  title: string;
  description: string;
  reward: number;
  /** Probability of full payout on accept. Remaining mass splits partial vs fail when partialRate > 0. */
  successRate: number;
  /**
   * Optional share of the outcome distribution for a partial payout (after success slice).
   * When omitted or 0, a miss is always fail @ 0.
   */
  partialRate?: number;
  /** Fraction of full reward paid on partial (default 0.25). */
  partialFraction?: number;
}

export type RiskyJobOutcome = "success" | "fail" | "partial";

export interface RiskyJobRunResult {
  result: RiskyJobOutcome;
  reward: number;
}

export interface RiskyJobRunOptions {
  random?: () => number;
}

function clampProb(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

/** Example payload matching the product brief (replay-friendly when paired with `random`). */
export const DELIVERY_JOB_EXAMPLE: RiskyJobEvent = {
  title: "A delivery job",
  description: "Someone asks you to move a package.",
  reward: 80,
  successRate: 0.8,
};

export function runJob(event: RiskyJobEvent, options?: RiskyJobRunOptions): RiskyJobRunResult {
  const rand = options?.random ?? Math.random;
  const fullReward = Math.max(0, Math.floor(Number(event.reward)));
  let success = clampProb(event.successRate);
  let partial = clampProb(event.partialRate ?? 0);

  const sum = success + partial;
  if (sum > 1) {
    success = success / sum;
    partial = partial / sum;
  }

  const roll = rand();
  if (roll < success) {
    return { result: "success", reward: fullReward };
  }

  if (roll < success + partial) {
    const frac = clampProb(event.partialFraction ?? 0.25);
    if (fullReward <= 0 || partial <= 0) {
      return { result: "partial", reward: 0 };
    }
    const raw = Math.floor(fullReward * frac);
    const payout = raw > 0 ? raw : Math.min(fullReward, 1);
    return { result: "partial", reward: payout };
  }

  return { result: "fail", reward: 0 };
}
