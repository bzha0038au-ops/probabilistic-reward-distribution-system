import type { SpillJobSessionState, ScamIntensity } from "../app-types";
import { clampHeat, createCups, createRound, ROUND_ECONOMY } from "./cup-engine";
import { pickNpcForRound } from "./npc-roster";

export const DEFAULT_SCAM_INTENSITY: ScamIntensity = "aggressive";

interface SpillJobCarry {
  nightCash: number;
  heat: number;
  roundIndex: number;
  consecutiveCaught: number;
}

const OPENING_FLOAT = 12_450;

export function createSpillJobBetState(args?: {
  intensity?: ScamIntensity;
  carry?: Partial<SpillJobCarry>;
}): SpillJobSessionState {
  const intensity = args?.intensity ?? DEFAULT_SCAM_INTENSITY;
  const carry: SpillJobCarry = {
    nightCash: args?.carry?.nightCash ?? OPENING_FLOAT,
    heat: args?.carry?.heat ?? 0,
    roundIndex: args?.carry?.roundIndex ?? 0,
    consecutiveCaught: args?.carry?.consecutiveCaught ?? 0,
  };
  const npc = pickNpcForRound(carry.roundIndex);

  return {
    phase: "bet",
    nightCash: carry.nightCash,
    bet: ROUND_ECONOMY[intensity].bet,
    intensity,
    cups: createCups(),
    tokenCupId: 0,
    npcGuessId: null,
    skillsArmed: [],
    skillsUsed: [],
    shuffleTimeline: null,
    npc,
    roundIndex: carry.roundIndex + 1,
    consecutiveCaught: carry.consecutiveCaught,
    heat: clampHeat(carry.heat),
    lastResultCopy: "",
    lastPayout: 0,
    lastSkillCue: null,
    cinematicLockUntil: null,
    npcMood: "idle",
  };
}

export function attachSpillJobShuffle(state: SpillJobSessionState, now: number): SpillJobSessionState {
  const round = createRound({
    runSeed: state.roundIndex || 1,
    intensity: state.intensity,
    heat: state.heat,
    now,
  });

  return {
    ...state,
    phase: "shuffle",
    bet: round.bet,
    tokenCupId: round.tokenCupId,
    cups: createCups(),
    skillsArmed: [],
    skillsUsed: [],
    shuffleTimeline: round.shuffleTimeline,
    npcGuessId: null,
    lastPayout: 0,
    lastResultCopy: "",
    lastSkillCue: null,
    cinematicLockUntil: null,
    npcMood: "staring",
  };
}

export function cloneSpillJobState(state: SpillJobSessionState | null): SpillJobSessionState | null {
  if (!state) {
    return null;
  }

  return {
    ...state,
    cups: state.cups.map((cup) => ({ ...cup })),
    skillsArmed: [...state.skillsArmed],
    skillsUsed: [...state.skillsUsed],
    shuffleTimeline: state.shuffleTimeline
      ? {
          ...state.shuffleTimeline,
          skillWindow: state.shuffleTimeline.skillWindow.map((window) => ({ ...window })),
          swapScript: state.shuffleTimeline.swapScript.map((step) => ({ ...step })),
        }
      : null,
    npc: { ...state.npc },
    lastSkillCue: state.lastSkillCue ? { ...state.lastSkillCue } : null,
  };
}
