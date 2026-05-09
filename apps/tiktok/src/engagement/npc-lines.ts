import type { EngagementTone } from "./types";

const TONE_LINES: Record<EngagementTone, string> = {
  near_miss: "You were so close.",
  loss: "Don't walk away now.",
  win: "You're on a streak.",
  big_win: "Tonight is your night.",
};

export const JACKPOT_NPC_LINE = "Tonight, you turn it around.";

export function npcLineForTone(tone: EngagementTone): string {
  return TONE_LINES[tone];
}
