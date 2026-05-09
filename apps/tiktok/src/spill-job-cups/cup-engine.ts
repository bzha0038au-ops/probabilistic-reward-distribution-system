import type {
  CupId,
  CupState,
  ScamIntensity,
  ShuffleTimeline,
  SkillId,
  SkillWindow,
  SpillJobSessionState,
} from "../app-types";
import { buildSwapScript } from "./choreography";
import { pickNpcGuess } from "./npc-roster";
import { SKILLS, SKILL_TIMING_TOLERANCE_MS } from "./scam-skills";

export interface RoundEconomy {
  bet: number;
  payoutMultiplier: number;
  heatPerWin: number;
  heatPerCaught: number;
  scamReward: number;
  skillBudget: number;
}

export const ROUND_ECONOMY: Record<ScamIntensity, RoundEconomy> = {
  honest: { bet: 5, payoutMultiplier: 1.5, heatPerWin: 1, heatPerCaught: 4, scamReward: 0, skillBudget: 0 },
  slight: { bet: 10, payoutMultiplier: 2, heatPerWin: 4, heatPerCaught: 9, scamReward: 4, skillBudget: 1 },
  aggressive: { bet: 25, payoutMultiplier: 3, heatPerWin: 9, heatPerCaught: 18, scamReward: 12, skillBudget: 2 },
  impossible: { bet: 50, payoutMultiplier: 5, heatPerWin: 16, heatPerCaught: 30, scamReward: 28, skillBudget: 3 },
};

export const SHUFFLE_DURATION_MS = 3500;
export const HEAT_BUST_THRESHOLD = 100;
export const CONSECUTIVE_CAUGHT_BUST = 3;

export function isCupId(value: number): value is CupId {
  return value === 0 || value === 1 || value === 2;
}

export function createCups(): CupState[] {
  return [
    { id: 0, revealed: false },
    { id: 1, revealed: false },
    { id: 2, revealed: false },
  ];
}

interface CreateRoundArgs {
  runSeed: number;
  intensity: ScamIntensity;
  heat: number;
  now: number;
}

export interface CreatedRound {
  bet: number;
  tokenCupId: CupId;
  shuffleTimeline: ShuffleTimeline;
}

function deterministicCupId(seed: number): CupId {
  const mod = ((seed % 3) + 3) % 3;
  return mod as CupId;
}

function pickWindowSlots(roundSeed: number, durationMs: number, count: number): { open: number; close: number }[] {
  if (count <= 0) {
    return [];
  }

  const slotWidth = Math.floor((durationMs - 600) / Math.max(1, count));
  const windows: { open: number; close: number }[] = [];
  for (let i = 0; i < count; i += 1) {
    const open = 400 + i * slotWidth + ((roundSeed + i * 17) % 180);
    const close = Math.min(durationMs - 200, open + 700);
    windows.push({ open, close });
  }
  return windows;
}

export function createRound(args: CreateRoundArgs): CreatedRound {
  const economy = ROUND_ECONOMY[args.intensity];
  const tokenCupId = deterministicCupId(args.runSeed * 7 + Math.floor(args.heat / 5));

  const skillIds: SkillId[] = ["shadow-swap", "palm-trick", "last-pour"];
  const slotPlan = pickWindowSlots(args.runSeed * 11 + args.heat, SHUFFLE_DURATION_MS, economy.skillBudget);
  const skillWindow: SkillWindow[] = slotPlan.map((slot, idx) => ({
    skillId: skillIds[(args.runSeed + idx) % skillIds.length] ?? "shadow-swap",
    openAtMs: slot.open,
    closeAtMs: slot.close,
  }));

  const { swapScript, peekSlot } = buildSwapScript({
    runSeed: args.runSeed,
    intensity: args.intensity,
    durationMs: SHUFFLE_DURATION_MS,
    reservedRanges: skillWindow.map((window) => ({ open: window.openAtMs, close: window.closeAtMs })),
  });

  return {
    bet: economy.bet,
    tokenCupId,
    shuffleTimeline: {
      startedAt: args.now,
      durationMs: SHUFFLE_DURATION_MS,
      skillWindow,
      swapScript,
      peekSlot,
    },
  };
}

export interface SkillApplication {
  ok: boolean;
  reason?: "no-shuffle" | "outside-window" | "already-used" | "unknown-skill";
  tokenCupId: CupId;
  heatDelta: number;
}

export function applySkill(state: SpillJobSessionState, skillId: SkillId, atMs: number): SkillApplication {
  const skill = SKILLS[skillId];
  if (!skill) {
    return { ok: false, reason: "unknown-skill", tokenCupId: state.tokenCupId, heatDelta: 0 };
  }

  if (state.skillsUsed.includes(skillId)) {
    return { ok: false, reason: "already-used", tokenCupId: state.tokenCupId, heatDelta: 0 };
  }

  if (!state.shuffleTimeline) {
    return { ok: false, reason: "no-shuffle", tokenCupId: state.tokenCupId, heatDelta: 0 };
  }

  const elapsed = atMs - state.shuffleTimeline.startedAt;
  const matchingWindow = state.shuffleTimeline.skillWindow.find((window) => window.skillId === skillId);
  if (!matchingWindow) {
    return { ok: false, reason: "outside-window", tokenCupId: state.tokenCupId, heatDelta: 0 };
  }

  const tolerance = SKILL_TIMING_TOLERANCE_MS;
  if (elapsed < matchingWindow.openAtMs - tolerance || elapsed > matchingWindow.closeAtMs + tolerance) {
    return { ok: false, reason: "outside-window", tokenCupId: state.tokenCupId, heatDelta: 0 };
  }

  return {
    ok: true,
    tokenCupId: skill.applyTo(state.tokenCupId),
    heatDelta: skill.heatCost,
  };
}

export interface ResolvedRound {
  npcGuessId: CupId;
  win: boolean;
  payout: number;
  heatDelta: number;
  consecutiveCaughtNext: number;
}

export function resolveGuess(state: SpillJobSessionState): ResolvedRound {
  const economy = ROUND_ECONOMY[state.intensity];
  const npcGuessId = pickNpcGuess(state);
  const win = npcGuessId !== state.tokenCupId;

  if (win) {
    const payout = Math.round(state.bet * economy.payoutMultiplier) + economy.scamReward;
    const skillHeat = state.skillsUsed.length * 2;
    return {
      npcGuessId,
      win: true,
      payout,
      heatDelta: economy.heatPerWin + skillHeat,
      consecutiveCaughtNext: 0,
    };
  }

  return {
    npcGuessId,
    win: false,
    payout: -state.bet,
    heatDelta: economy.heatPerCaught,
    consecutiveCaughtNext: state.consecutiveCaught + 1,
  };
}

export function shouldBustOut(heat: number, consecutiveCaught: number): boolean {
  return heat >= HEAT_BUST_THRESHOLD || consecutiveCaught >= CONSECUTIVE_CAUGHT_BUST;
}

export function clampHeat(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    return 0;
  }
  if (value > HEAT_BUST_THRESHOLD) {
    return HEAT_BUST_THRESHOLD;
  }
  return value;
}
