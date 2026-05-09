/**
 * Lightweight "Off the Books" risky job — weighted outcomes + hidden session psych tuning.
 * Rolls delegate to `./risky-job-event` (`runJob` on `RiskyJobEvent`) after luck-nudging rates.
 */

import type { AppLocale } from "./app-types";
import { tr } from "./i18n/catalog";
import { runJob as resolveRiskyJobRoll, type RiskyJobEvent } from "./risky-job-event";

export type OffBooksTag = "courier" | "lookout" | "fence" | "cleanup" | "shadow";
export type OffBooksToolId = "fixer" | "lookout" | "plates";

export interface Job {
  id: string;
  title: string;
  description: string;
  reward: number;
  successRate: number;
  partialRate: number;
  failRate: number;
  tag?: OffBooksTag;
  bustPenalty?: number;
  partialFraction?: number;
}

export type JobRunResultKind = "success" | "partial" | "fail";

export interface JobRunResult {
  result: JobRunResultKind;
  reward: number;
}

export interface OffBooksPsychState {
  /** Small additive tilt on success weight before roll (clamped). */
  luckNudge: number;
  /** Full successes in a row since last partial/fail. */
  streakSuccesses: number;
  /** Explicit street heat carried across sessions. */
  heat: number;
}

export interface OffBooksJobResultEvent {
  result: JobRunResultKind;
  reward: number;
  newBalance: number;
}

let jobResultHandler: ((evt: OffBooksJobResultEvent) => void) | undefined;
const OFF_BOOKS_BOARD_COPY = [
  {
    titleKey: "offBooksBoardJob1Title",
    descriptionKey: "offBooksBoardJob1Desc",
    reward: 1200,
    successRate: 0.52,
    partialRate: 0.18,
    failRate: 0.3,
    bustPenalty: 1000,
    partialFraction: 0.34,
    tag: "courier" as const,
  },
  {
    titleKey: "offBooksBoardJob2Title",
    descriptionKey: "offBooksBoardJob2Desc",
    reward: 2000,
    successRate: 0.4,
    partialRate: 0.35,
    failRate: 0.25,
    bustPenalty: 1500,
    partialFraction: 0.28,
    tag: "cleanup" as const,
  },
  {
    titleKey: "offBooksBoardJob3Title",
    descriptionKey: "offBooksBoardJob3Desc",
    reward: 1500,
    successRate: 0.48,
    partialRate: 0.17,
    failRate: 0.35,
    bustPenalty: 1000,
    partialFraction: 0.3,
    tag: "fence" as const,
  },
  {
    titleKey: "offBooksBoardJob4Title",
    descriptionKey: "offBooksBoardJob4Desc",
    reward: 2400,
    successRate: 0.4,
    partialRate: 0.14,
    failRate: 0.46,
    bustPenalty: 2000,
    partialFraction: 0.24,
    tag: "shadow" as const,
  },
] as const;

export const OFF_BOOKS_TOOLS: Readonly<Record<OffBooksToolId, { cost: number }>> = {
  fixer: { cost: 20 },
  lookout: { cost: 10 },
  plates: { cost: 15 },
};

export function setOnJobResult(handler: ((evt: OffBooksJobResultEvent) => void) | undefined): void {
  jobResultHandler = handler;
}

export function emitOnJobResult(evt: OffBooksJobResultEvent): void {
  jobResultHandler?.(evt);
}

export function createInitialOffBooksPsych(): OffBooksPsychState {
  return { luckNudge: 0, streakSuccesses: 0, heat: 0 };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizeJobRates(job: Job): Job {
  const s = job.successRate;
  const p = job.partialRate;
  const f = job.failRate;
  const sum = s + p + f;
  if (!Number.isFinite(sum) || sum <= 0) {
    return { ...job, successRate: 1 / 3, partialRate: 1 / 3, failRate: 1 / 3 };
  }
  return {
    ...job,
    successRate: s / sum,
    partialRate: p / sum,
    failRate: f / sum,
  };
}

function clampHeat(heat: number): number {
  if (!Number.isFinite(heat)) {
    return 0;
  }
  return clamp(heat, 0, 5);
}

function defaultBustPenalty(reward: number): number {
  return Math.max(8, Math.floor(reward * 0.18));
}

function buildJobId(rand: () => number): string {
  const a = Math.floor(rand() * 0xffffff)
    .toString(36)
    .padStart(4, "0");
  const b = Math.floor(rand() * 0xffffff)
    .toString(36)
    .padStart(4, "0");
  return `ob-${a}-${b}`;
}

function applyHeatToJob(job: Job, heat: number): Job {
  const normalized = normalizeJobRates(job);
  const appliedHeat = clampHeat(heat);
  const successPenalty = Math.min(normalized.successRate, appliedHeat * 0.03);
  return normalizeJobRates({
    ...normalized,
    successRate: normalized.successRate - successPenalty,
    failRate: normalized.failRate + successPenalty,
    bustPenalty: Math.max(0, Math.floor((normalized.bustPenalty ?? defaultBustPenalty(normalized.reward)) + appliedHeat * 5)),
  });
}

function buildGeneratedJob(
  locale: AppLocale,
  heat: number,
  rand: () => number,
  index: number,
): Job {
  const copy = OFF_BOOKS_BOARD_COPY[index % OFF_BOOKS_BOARD_COPY.length] ?? OFF_BOOKS_BOARD_COPY[0];
  const base = buildJob(
    buildJobId(rand),
    tr(locale, copy.titleKey),
    tr(locale, copy.descriptionKey),
    {
      reward: copy.reward,
      successRate: copy.successRate,
      partialRate: copy.partialRate,
      failRate: copy.failRate,
    },
  );
  return applyHeatToJob(
    normalizeJobRates({
      ...base,
      tag: copy.tag,
      bustPenalty: copy.bustPenalty,
      partialFraction: copy.partialFraction,
    }),
    heat,
  );
}

export function generateOffBooksBoard(locale: AppLocale, heat: number, rand: () => number = Math.random): Job[] {
  return OFF_BOOKS_BOARD_COPY.map((_, index) => buildGeneratedJob(locale, heat, rand, index));
}

export function applyToolToJob(job: Job, toolId: OffBooksToolId): Job {
  const normalized = normalizeJobRates(job);
  switch (toolId) {
    case "fixer": {
      const failShift = Math.min(0.1, normalized.failRate);
      return normalizeJobRates({
        ...normalized,
        successRate: normalized.successRate + 0.1,
        failRate: normalized.failRate - failShift,
        partialRate: normalized.partialRate - Math.max(0, 0.1 - failShift),
      });
    }
    case "lookout": {
      const moved = Math.min(0.15, normalized.failRate);
      return normalizeJobRates({
        ...normalized,
        partialRate: normalized.partialRate + moved,
        failRate: normalized.failRate - moved,
      });
    }
    case "plates":
      return {
        ...normalized,
        bustPenalty: 0,
      };
  }
}

/** Sample reward 40–120 and correlated risk: higher payout → lower success. */
export function sampleJobEconomics(rand: () => number): Pick<Job, "reward" | "successRate" | "partialRate" | "failRate"> {
  const reward = Math.floor(40 + rand() * 81);
  const riskT = (reward - 40) / 80;
  const successRate = 0.85 - riskT * 0.25;
  const remainder = 1 - successRate;
  const partialShare = 0.35 + rand() * 0.5;
  const partialRate = remainder * partialShare;
  const failRate = remainder * (1 - partialShare);
  return { reward, successRate, partialRate, failRate };
}

export function buildJob(
  id: string,
  title: string,
  description: string,
  economics: Pick<Job, "reward" | "successRate" | "partialRate" | "failRate">,
): Job {
  return normalizeJobRates({
    id,
    title,
    description,
    reward: economics.reward,
    successRate: economics.successRate,
    partialRate: economics.partialRate,
    failRate: economics.failRate,
  });
}

function applyLuckNudge(job: Job, luckNudge: number): Job {
  const base = normalizeJobRates(job);
  let s = base.successRate + luckNudge;
  s = clamp(s, 0.04, 0.92);
  const rem = 1 - s;
  const denom = base.partialRate + base.failRate;
  const ratioP = denom > 0 ? base.partialRate / denom : 0.5;
  return normalizeJobRates({
    ...base,
    successRate: s,
    partialRate: rem * ratioP,
    failRate: rem * (1 - ratioP),
  });
}

export function runJob(
  job: Job,
  options?: {
    luckNudge?: number;
    random?: () => number;
  },
): JobRunResult {
  const rolled = applyLuckNudge(normalizeJobRates(job), options?.luckNudge ?? 0);
  const ev: RiskyJobEvent = {
    title: rolled.title,
    description: rolled.description,
    reward: rolled.reward,
    successRate: rolled.successRate,
    partialRate: rolled.partialRate,
    partialFraction: rolled.partialFraction,
  };
  return resolveRiskyJobRoll(ev, { random: options?.random });
}

export function tweakPsychAfterOutcome(psych: OffBooksPsychState, outcome: JobRunResultKind): void {
  const minNudge = -0.038;
  const maxNudge = 0.048;
  if (outcome === "fail") {
    psych.streakSuccesses = 0;
    psych.luckNudge = clamp(psych.luckNudge + 0.027, minNudge, maxNudge);
    psych.heat = clampHeat(psych.heat + 1);
    return;
  }
  if (outcome === "partial") {
    psych.streakSuccesses = 0;
    psych.luckNudge = clamp(psych.luckNudge + 0.012, minNudge, maxNudge);
    psych.heat = clampHeat(psych.heat + 0.5);
    return;
  }
  psych.streakSuccesses += 1;
  const streakPenalty = Math.min(psych.streakSuccesses - 1, 3) * 0.007;
  psych.luckNudge = clamp(psych.luckNudge - (0.009 + streakPenalty), minNudge, maxNudge);
  psych.heat = clampHeat(psych.heat - 0.5);
}

export function applyJobPayout(balance: number, payout: number): number {
  return balance + payout;
}
