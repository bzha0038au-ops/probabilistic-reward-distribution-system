import type { ScratchLotterySku } from "../app-types";
import { revealScratchCard } from "./tiktok-actions";
import type { PlayActionContext } from "./play-actions";

function requireScratchLottery(context: PlayActionContext) {
  const sl = context.state.play.scratchLottery;
  if (context.state.play.stage !== "ticket" || !sl) {
    return null;
  }

  return sl;
}

export function selectScratchSku(context: PlayActionContext, sku: ScratchLotterySku): void {
  const sl = requireScratchLottery(context);
  if (!sl || sl.phase !== "shop") {
    return;
  }

  sl.selectedSku = sku;
  context.persistProgress();
  context.navigateToCurrentState();
}

export function buyScratchCard(context: PlayActionContext): void {
  void context;
}

export function scratchLotteryCompleteMask(context: PlayActionContext, appRoot: HTMLElement): void {
  const sl = requireScratchLottery(context);
  if (!sl?.activeCard) {
    return;
  }

  if (sl.phase !== "card_ready" && sl.phase !== "scratching") {
    return;
  }

  sl.phase = "reveal_pending";
  sl.scratchRatio = 1;
  context.persistProgress();

  const wrap = appRoot.querySelector("[data-scratch-lottery-stack]");
  wrap?.classList.add("scratch-lottery-stack--glow");

  window.setTimeout(() => {
    wrap?.classList.remove("scratch-lottery-stack--glow");
    const current = requireScratchLottery(context);
    if (!current?.activeCard || current.phase !== "reveal_pending") {
      return;
    }
    void revealScratchCard(context, current.activeCard.cardId, current.scratchRatio);
  }, 340);
}

export function scratchLotteryNotifyScratchStart(context: PlayActionContext): void {
  const sl = requireScratchLottery(context);
  if (!sl || sl.phase !== "card_ready") {
    return;
  }

  sl.phase = "scratching";
}

export function settleScratchLotteryReward(context: PlayActionContext): void {
  void context;
}

export function scratchLotterySyncProgress(context: PlayActionContext, ratio: number): void {
  const sl = requireScratchLottery(context);
  if (!sl) {
    return;
  }

  sl.scratchRatio = ratio;
}
