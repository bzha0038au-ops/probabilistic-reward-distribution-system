import type { CupId, SkillId } from "../app-types";

export interface SkillDefinition {
  id: SkillId;
  label: string;
  blurb: string;
  heatCost: number;
  applyTo: (tokenCupId: CupId) => CupId;
}

export const SKILL_TIMING_TOLERANCE_MS = 200;

function shiftCup(tokenCupId: CupId, by: number): CupId {
  const next = (((tokenCupId + by) % 3) + 3) % 3;
  return next as CupId;
}

export const SKILLS: Record<SkillId, SkillDefinition> = {
  "shadow-swap": {
    id: "shadow-swap",
    label: "Shadow Swap",
    blurb: "Swap the winning cup during a lighting flicker.",
    heatCost: 6,
    applyTo: (tokenCupId) => shiftCup(tokenCupId, 1),
  },
  "palm-trick": {
    id: "palm-trick",
    label: "Palm Trick",
    blurb: "Hide the token in your palm and slip it under the middle cup.",
    heatCost: 10,
    applyTo: () => 1,
  },
  "last-pour": {
    id: "last-pour",
    label: "Last Pour",
    blurb: "Dramatic final pour. The cup people remember is never the cup with the token.",
    heatCost: 18,
    applyTo: (tokenCupId) => shiftCup(tokenCupId, 2),
  },
};

export const SKILL_ORDER: SkillId[] = ["shadow-swap", "palm-trick", "last-pour"];
