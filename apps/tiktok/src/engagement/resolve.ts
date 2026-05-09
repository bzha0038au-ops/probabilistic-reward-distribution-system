import { dropForGame } from "./drops";
import { engagementJackpotReward, rollEngagementJackpot } from "./jackpot";
import { JACKPOT_NPC_LINE, npcLineForTone } from "./npc-lines";
import type {
  EngagementDrop,
  HubEngagementResult,
  HubEngagementResultKind,
  ResolveEngagementParams,
} from "./types";

export function resolveEngagementOutcome(params: ResolveEngagementParams): HubEngagementResult {
  const rng = params.rng ?? Math.random;
  const jp = rollEngagementJackpot(rng);

  let reward = Math.max(0, Math.floor(params.baseReward));
  let result: HubEngagementResultKind = params.result;
  let isJackpot = false;
  let multiplier: number | undefined =
    params.blackjackPayoutMultiplier !== undefined && params.blackjackPayoutMultiplier > 1
      ? params.blackjackPayoutMultiplier
      : undefined;

  let npcLine = npcLineForTone(params.tone);

  if (jp.hit) {
    reward = engagementJackpotReward(params.baseReward, jp.multiplier);
    result = "jackpot";
    isJackpot = true;
    multiplier = jp.multiplier;
    npcLine = JACKPOT_NPC_LINE;
  }

  const drop = params.grantDrop ? dropForGame(params.game) : undefined;

  return {
    result,
    reward,
    multiplier,
    isJackpot,
    drop,
    npcLine,
  };
}

export function applyEngagementDrop(
  inventory: { freeSlotSpins: number; blackjackDoubleTokens: number; highMultiplierTickets: number },
  drop: EngagementDrop | undefined,
): void {
  if (!drop) {
    return;
  }
  switch (drop.kind) {
    case "free_slot_spin":
      inventory.freeSlotSpins += drop.quantity;
      break;
    case "blackjack_double_token":
      inventory.blackjackDoubleTokens += drop.quantity;
      break;
    case "high_multiplier_ticket":
      inventory.highMultiplierTickets += drop.quantity;
      break;
    default:
      break;
  }
}
