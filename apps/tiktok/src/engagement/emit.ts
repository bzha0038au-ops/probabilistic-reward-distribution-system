import type {
  AppState,
  BlackjackRoundResult,
  PlayState,
  ScratchLotteryOutcome,
  ScratchLotterySku,
  SlotSymbolId,
  SlotTier,
} from "../app-types";
import { requestEngagementFx } from "../phaser/engagement-fx-bridge";
import { applyEngagementDrop, resolveEngagementOutcome } from "./resolve";
import type { EngagementTone, HubEngagementResultKind } from "./types";
import { isSlotNearMiss } from "../slot-machine/logic";

export const HIGH_MULTIPLIER_TICKET_FACTOR = 2.5;

function scratchTone(outcome: ScratchLotteryOutcome, sku: ScratchLotterySku): EngagementTone {
  if (outcome.kind === "bonus") {
    return "big_win";
  }
  if (outcome.kind === "win" && outcome.payoutCoins >= 80) {
    return "big_win";
  }
  if (outcome.kind === "win") {
    return "win";
  }
  if (outcome.kind === "lose" && sku === "risky") {
    return "near_miss";
  }
  return "loss";
}

export function emitScratchEngagement(
  state: AppState,
  args: { payout: number; outcome: ScratchLotteryOutcome; sku: ScratchLotterySku },
): void {
  const tone = scratchTone(args.outcome, args.sku);
  const result: HubEngagementResultKind = args.outcome.kind === "lose" ? "lose" : "win";
  const res = resolveEngagementOutcome({
    game: "scratch",
    baseReward: args.payout,
    tone,
    result,
    grantDrop: true,
  });
  applyEngagementDrop(state.hubEngagement, res.drop);
  state.hubEngagement.lastOutcome = res;
  if (res.isJackpot) {
    requestEngagementFx({ kind: "jackpot" });
  }
}

function slotTone(
  tier: SlotTier,
  payout: number,
  bet: number,
  symbols: readonly [SlotSymbolId, SlotSymbolId, SlotSymbolId],
): EngagementTone {
  const big = tier === "big" || tier === "jackpot" || (bet > 0 && payout >= bet * 10);
  if (big) {
    return "big_win";
  }
  if (tier === "lose") {
    return isSlotNearMiss(symbols) ? "near_miss" : "loss";
  }
  return "win";
}

export function emitSlotEngagement(
  state: AppState,
  args: {
    payout: number;
    tier: SlotTier;
    bet: number;
    symbols: readonly [SlotSymbolId, SlotSymbolId, SlotSymbolId];
  },
): void {
  const tone = slotTone(args.tier, args.payout, args.bet, args.symbols);
  const result: HubEngagementResultKind = args.tier === "lose" ? "lose" : "win";
  const res = resolveEngagementOutcome({
    game: "slot",
    baseReward: args.payout,
    tone,
    result,
    grantDrop: args.tier !== "lose",
  });
  applyEngagementDrop(state.hubEngagement, res.drop);
  state.hubEngagement.lastOutcome = res;
  if (res.isJackpot) {
    requestEngagementFx({ kind: "jackpot" });
  }
}

function blackjackTone(br: BlackjackRoundResult, play: PlayState): EngagementTone {
  const sfx = br.sfx;
  if (sfx === "player_natural" || sfx === "dealer_bust") {
    return "big_win";
  }
  if (sfx === "player_win" && play.blackjackLastNetGain >= play.rexStake * 2) {
    return "big_win";
  }
  if (sfx === "player_win") {
    return "win";
  }
  if (sfx === "push" || sfx === "push_double_natural") {
    return "near_miss";
  }
  if (sfx === "house_win") {
    const dt = Number(br.lineVars?.dt ?? 0);
    const pt = Number(br.lineVars?.pt ?? 0);
    if (pt >= 20 && dt > pt) {
      return "near_miss";
    }
    return "loss";
  }
  return "loss";
}

export function emitBlackjackEngagement(state: AppState, play: PlayState): void {
  const br = play.blackjackRoundResult;
  if (!br || play.stage !== "blackjack") {
    return;
  }

  const net = play.blackjackLastNetGain;
  const tone = blackjackTone(br, play);
  const result: HubEngagementResultKind = net > 0 ? "win" : net < 0 ? "lose" : "push";
  const mult =
    typeof play.blackjackPayoutMultiplier === "number" && play.blackjackPayoutMultiplier > 1
      ? play.blackjackPayoutMultiplier
      : undefined;
  const res = resolveEngagementOutcome({
    game: "blackjack",
    baseReward: Math.max(0, net),
    tone,
    result,
    grantDrop: net > 0,
    blackjackPayoutMultiplier: mult,
  });
  applyEngagementDrop(state.hubEngagement, res.drop);
  state.hubEngagement.lastOutcome = res;
  play.blackjackPayoutMultiplier = 1;
  if (res.isJackpot) {
    requestEngagementFx({ kind: "jackpot" });
  }
}
