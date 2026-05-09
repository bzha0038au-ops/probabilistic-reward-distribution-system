import bunnyPortrait from "../assets/npc1.png";
import foxPortrait from "../assets/npc2.png";
import bullPortrait from "../assets/npc3.png";
import porcupinePortrait from "../assets/npc4.png";
import type {
  CupId,
  NpcMood,
  NpcPersonality,
  NpcSpecies,
  SpillJobNpcState,
  SpillJobSessionState,
} from "../app-types";

export type NpcToleranceTier = "low" | "medium" | "high";

export interface NpcArchetype {
  species: NpcSpecies;
  label: string;
  personality: NpcPersonality;
  tolerance: number;
  toleranceTier: NpcToleranceTier;
  brings: number;
  drunkLevel: number;
  accent: string;
  portraitSrc: string;
  taunt: string;
  caughtMood: NpcMood;
  pickGuess: (state: SpillJobSessionState) => CupId;
}

export const NPC_DISPLAY_ORDER: readonly NpcSpecies[] = [
  "fox-lady",
  "velvet-bunny",
  "bull-bruiser",
  "porcupine-boss",
];

function shift(value: number, by: number): CupId {
  const next = (((value + by) % 3) + 3) % 3;
  return next as CupId;
}

const FOX_LADY: NpcArchetype = {
  species: "fox-lady",
  label: "Fox Lady",
  personality: "confident",
  tolerance: 0.56,
  toleranceTier: "medium",
  brings: 500,
  drunkLevel: 2,
  accent: "#f37cc6",
  portraitSrc: foxPortrait,
  taunt: '"My money says you blink before I do."',
  caughtMood: "cheering",
  pickGuess: (state) => {
    if (state.skillsUsed.length === 0) {
      return shift(state.tokenCupId, state.roundIndex % 3 === 0 ? 0 : 1);
    }
    if (state.heat >= 70) {
      return shift(state.tokenCupId, state.roundIndex % 2 === 0 ? 0 : 1);
    }
    return shift(state.tokenCupId, 2);
  },
};

const VELVET_BUNNY: NpcArchetype = {
  species: "velvet-bunny",
  label: "Velvet Bunny",
  personality: "teasing",
  tolerance: 0.34,
  toleranceTier: "low",
  brings: 320,
  drunkLevel: 1,
  accent: "#9e6cf8",
  portraitSrc: bunnyPortrait,
  taunt: '"Slow it down, sweetheart. I like to pretend I have a chance."',
  caughtMood: "cheering",
  pickGuess: (state) => {
    const wobble = (state.roundIndex + state.skillsUsed.length + Math.floor(state.heat / 25)) % 3;
    if (wobble === 0) {
      return 1;
    }
    return shift(state.tokenCupId, wobble === 1 ? 1 : 2);
  },
};

const BULL_BRUISER: NpcArchetype = {
  species: "bull-bruiser",
  label: "Bull Bruiser",
  personality: "worn",
  tolerance: 0.48,
  toleranceTier: "medium",
  brings: 760,
  drunkLevel: 3,
  accent: "#d88d54",
  portraitSrc: bullPortrait,
  taunt: '"Middle cup. Unless you twitch. Then I break your wrist."',
  caughtMood: "enraged",
  pickGuess: (state) => {
    if (state.skillsUsed.length === 0) {
      return state.roundIndex % 2 === 0 ? 1 : shift(state.tokenCupId, 1);
    }
    if (state.heat >= 65) {
      return shift(state.tokenCupId, 0);
    }
    return shift(state.tokenCupId, 1);
  },
};

const PORCUPINE_BOSS: NpcArchetype = {
  species: "porcupine-boss",
  label: "Porcupine Boss",
  personality: "calculating",
  tolerance: 0.84,
  toleranceTier: "high",
  brings: 1200,
  drunkLevel: 1,
  accent: "#d4ad68",
  portraitSrc: porcupinePortrait,
  taunt: '"The trick is never the hands. It is what the room remembers."',
  caughtMood: "enraged",
  pickGuess: (state) => {
    if (state.skillsUsed.length === 0) {
      const swing = (state.roundIndex + Math.floor(state.heat / 10)) % 3;
      return swing === 0 ? state.tokenCupId : shift(state.tokenCupId, swing === 1 ? 1 : 2);
    }
    if (state.heat >= 55) {
      return state.tokenCupId;
    }
    const offset = state.skillsUsed.length % 2 === 0 ? 1 : 0;
    return shift(state.tokenCupId, offset);
  },
};

export const NPC_ROSTER: Record<NpcSpecies, NpcArchetype> = {
  "fox-lady": FOX_LADY,
  "velvet-bunny": VELVET_BUNNY,
  "bull-bruiser": BULL_BRUISER,
  "porcupine-boss": PORCUPINE_BOSS,
};

export function pickNpcForRound(roundIndex: number): SpillJobNpcState {
  const species = NPC_DISPLAY_ORDER[((roundIndex % NPC_DISPLAY_ORDER.length) + NPC_DISPLAY_ORDER.length) % NPC_DISPLAY_ORDER.length]!;
  const archetype = NPC_ROSTER[species];
  return {
    species: archetype.species,
    mood: archetype.personality,
    tolerance: archetype.tolerance,
  };
}

export function pickNpcGuess(state: SpillJobSessionState): CupId {
  return NPC_ROSTER[state.npc.species].pickGuess(state);
}

export function caughtNpcMoodFor(species: NpcSpecies): NpcMood {
  return NPC_ROSTER[species].caughtMood;
}
