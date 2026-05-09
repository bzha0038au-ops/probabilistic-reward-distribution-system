import {
  clampBetToTable,
  effectiveCoverCharge,
  snapBuyInToTable,
} from "../blackjack/tables";
import { formatMoney } from "../game-utils";
import { getPlayRoute } from "../routes";
import { createIntroPlayState } from "../state";
import {
  applyBlackjackLobby,
  applyBlackjackSessionSnapshot,
  applyMarketPurchaseResponse,
  applyMarketSnapshot,
  applyOffBooksRunResponse,
  applyOffBooksSnapshot,
  applyRunSnapshot,
  applyScratchCardPurchaseResponse,
  applyScratchCardRevealResponse,
  applyScratchCardSettleResponse,
  applySlotSpinSettleResponse,
  applyStorySnapshot,
  applyWalletSnapshot,
  mapPendingBuffs,
  syncAppStateFromBackendBootstrap,
} from "../tiktok-backend-sync";
import type { PlayActionContext } from "./play-actions";

function actionErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

function reportActionError(
  context: PlayActionContext,
  error: unknown,
  fallback: string,
): void {
  const message = actionErrorMessage(error, fallback);
  context.state.live.dashboardMessage = message;
  context.state.runtimeMessage = message;
  context.recordBeat(message);
  context.render();
}

function commitAndSyncRoute(context: PlayActionContext): void {
  context.persistProgress();
  context.navigateToCurrentState();
}

function persistAndRender(context: PlayActionContext): void {
  context.persistProgress();
  context.render();
}

function canUseLiveBackend(context: PlayActionContext): boolean {
  return (
    context.state.live.authStatus === "ready" &&
    context.state.live.sessionKind === "tiktok" &&
    Boolean(context.state.live.appToken?.trim())
  );
}

function openPreviewRoute(context: PlayActionContext, route: Parameters<PlayActionContext["navigateToRoute"]>[0]): void {
  context.navigateToRoute(route);
  context.persistProgress();
}

function nextIdempotencyKey(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}:${crypto.randomUUID()}`;
  }
  return `${prefix}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;
}

function requireRunId(context: PlayActionContext): string | null {
  return context.state.play.runId;
}

function requireBlackjackSessionId(context: PlayActionContext): string | null {
  return context.state.play.blackjackSessionId;
}

function findBlackjackTable(
  context: PlayActionContext,
  tableId: "alley" | "middeck" | "penthouse" | null,
) {
  if (!tableId) {
    return null;
  }

  return (
    context.state.play.blackjackLobbyTables.find((table) => table.id === tableId) ??
    null
  );
}

export function resetToIntro(context: PlayActionContext): void {
  context.state.activeTab = "play";
  context.state.daySleepHudOpen = false;
  context.state.play = createIntroPlayState(
    context.state.cash,
    context.state.play.pendingBuffs,
    context.state.play,
  );
  context.navigateToRoute(getPlayRoute("intro"));
  context.persistProgress();
}

export async function openMarket(context: PlayActionContext): Promise<void> {
  if (!canUseLiveBackend(context)) {
    openPreviewRoute(context, { tab: "market" });
    return;
  }

  try {
    const market = await context.backend.getMarketDaily();
    applyMarketSnapshot(context.state, market);
    context.navigateToRoute({ tab: "market" });
    context.persistProgress();
  } catch (error) {
    reportActionError(context, error, "Failed to load the market.");
  }
}

export async function purchaseMarketDeal(
  context: PlayActionContext,
  dealId: string,
): Promise<void> {
  try {
    const response = await context.backend.purchaseMarketDeal(dealId);
    applyMarketPurchaseResponse(context.state, response);
    if (response.market.lastResult) {
      context.recordBeat(response.market.lastResult.npcLine);
    }
    context.persistProgress();
    context.render();
  } catch (error) {
    reportActionError(context, error, "Failed to purchase the market deal.");
  }
}

export async function startRun(context: PlayActionContext): Promise<void> {
  if (!canUseLiveBackend(context)) {
    openPreviewRoute(context, getPlayRoute("ticket"));
    return;
  }

  try {
    const run = await context.backend.createRun();
    applyRunSnapshot(context.state, run, mapPendingBuffs(run.pendingBuffs));
    context.recordBeat(`Run ${run.runCount} begins with ${formatMoney(run.scratchTotal)}.`);
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to start the run.");
  }
}

export async function revealOpeningStrip(
  context: PlayActionContext,
): Promise<void> {
  const runId = requireRunId(context);
  if (!runId) {
    return;
  }

  try {
    const run = await context.backend.revealRunOpening(runId);
    applyRunSnapshot(context.state, run, mapPendingBuffs(run.pendingBuffs));
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to reveal the run opening.");
  }
}

export async function continueTicket(context: PlayActionContext): Promise<void> {
  const runId = requireRunId(context);
  if (!runId) {
    return;
  }

  try {
    const run = await context.backend.continueRun(runId);
    applyRunSnapshot(context.state, run, mapPendingBuffs(run.pendingBuffs));
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to continue the run.");
  }
}

export async function revealSlot(
  context: PlayActionContext,
  slotId: number,
): Promise<void> {
  if (slotId !== 2) {
    return;
  }

  const runId = requireRunId(context);
  if (!runId) {
    return;
  }

  try {
    const run = await context.backend.finalRevealRun(runId);
    applyRunSnapshot(context.state, run, mapPendingBuffs(run.pendingBuffs));
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to reveal the final slot.");
  }
}

export async function cashOut(context: PlayActionContext): Promise<void> {
  const runId = requireRunId(context);
  if (!runId) {
    return;
  }

  try {
    const run = await context.backend.cashOutRun(runId);
    applyRunSnapshot(context.state, run, mapPendingBuffs(run.pendingBuffs));
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to cash out the run.");
  }
}

export async function takeBossLoan(
  context: PlayActionContext,
  amount: number,
): Promise<void> {
  const runId = requireRunId(context);
  if (!runId) {
    return;
  }

  try {
    const run = await context.backend.applyRunLoan(runId, amount);
    applyRunSnapshot(context.state, run, mapPendingBuffs(run.pendingBuffs));
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to take the boss loan.");
  }
}

export async function playAgain(context: PlayActionContext): Promise<void> {
  const play = context.state.play;
  const runId = requireRunId(context);
  if (!runId || (play.stage !== "bust" && play.stage !== "walk-away")) {
    resetToIntro(context);
    return;
  }

  try {
    context.state.daySleepHudOpen = false;
    const bootstrap = await context.backend.closeRunDay(runId, play.stage);
    syncAppStateFromBackendBootstrap(context.state, bootstrap);
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to close the story day.");
  }
}

export async function startBlackjack(context: PlayActionContext): Promise<void> {
  if (!canUseLiveBackend(context)) {
    openPreviewRoute(context, getPlayRoute("blackjack"));
    return;
  }

  try {
    const lobby = await context.backend.enterBlackjack("landing");
    applyBlackjackLobby(context.state, lobby);
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to enter blackjack.");
  }
}

export async function faceRex(context: PlayActionContext): Promise<void> {
  const play = context.state.play;
  if (play.stage !== "ticket-win" && play.stage !== "walk-away") {
    return;
  }

  try {
    const lobby = await context.backend.enterBlackjack(
      play.stage === "ticket-win" ? "scratch-win" : "walk-away",
    );
    applyBlackjackLobby(context.state, lobby);
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to enter blackjack.");
  }
}

export function blackjackSelectTable(
  context: PlayActionContext,
  tableId: "alley" | "middeck" | "penthouse",
): void {
  const table = findBlackjackTable(context, tableId);
  if (!table) {
    return;
  }

  const play = context.state.play;
  play.blackjackSelectedTableId = tableId;
  play.blackjackVenuePhase = "entry_check";
  const playableAfterCover = Math.max(
    0,
    play.scratchTotal - effectiveCoverCharge(play, table),
  );
  play.blackjackPendingBuyIn = snapBuyInToTable(
    playableAfterCover,
    table,
    table.minBuyIn,
  );
  persistAndRender(context);
}

export function blackjackCancelEntry(context: PlayActionContext): void {
  const play = context.state.play;
  play.blackjackVenuePhase = "lobby";
  play.blackjackSelectedTableId = null;
  play.blackjackPendingBuyIn = 0;
  persistAndRender(context);
}

export function blackjackAdjustPendingBuy(
  context: PlayActionContext,
  delta: number,
): void {
  const play = context.state.play;
  const table = findBlackjackTable(context, play.blackjackSelectedTableId);
  if (!table || play.blackjackVenuePhase !== "entry_check") {
    return;
  }

  const playableAfterCover = Math.max(
    0,
    play.scratchTotal - effectiveCoverCharge(play, table),
  );
  play.blackjackPendingBuyIn = snapBuyInToTable(
    playableAfterCover,
    table,
    play.blackjackPendingBuyIn + delta,
  );
  persistAndRender(context);
}

export function blackjackMaxPendingBuy(context: PlayActionContext): void {
  const play = context.state.play;
  const table = findBlackjackTable(context, play.blackjackSelectedTableId);
  if (!table || play.blackjackVenuePhase !== "entry_check") {
    return;
  }

  const playableAfterCover = Math.max(
    0,
    play.scratchTotal - effectiveCoverCharge(play, table),
  );
  play.blackjackPendingBuyIn = snapBuyInToTable(
    playableAfterCover,
    table,
    playableAfterCover,
  );
  persistAndRender(context);
}

export async function blackjackConfirmSeat(
  context: PlayActionContext,
): Promise<void> {
  const play = context.state.play;
  if (play.blackjackVenuePhase !== "entry_check" || !play.blackjackSelectedTableId) {
    return;
  }

  try {
    const session = await context.backend.createBlackjackSession(
      play.blackjackSelectedTableId,
      play.blackjackPendingBuyIn,
    );
    applyBlackjackSessionSnapshot(context.state, session);
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to sit at the blackjack table.");
  }
}

export function adjustBlackjackBet(
  context: PlayActionContext,
  delta: number,
): void {
  const play = context.state.play;
  const table = findBlackjackTable(context, play.blackjackSeatedTableId);
  if (!table || play.blackjackPhase !== "betting") {
    return;
  }

  if (play.blackjackRailChips < table.minBet) {
    return;
  }

  play.blackjackStagingBet = clampBetToTable(
    play.blackjackRailChips,
    table,
    play.blackjackStagingBet + delta,
  );
  persistAndRender(context);
}

export function maxBlackjackBet(context: PlayActionContext): void {
  const play = context.state.play;
  const table = findBlackjackTable(context, play.blackjackSeatedTableId);
  if (!table || play.blackjackPhase !== "betting") {
    return;
  }

  play.blackjackStagingBet = clampBetToTable(
    play.blackjackRailChips,
    table,
    play.blackjackRailChips,
  );
  persistAndRender(context);
}

export async function blackjackDeal(context: PlayActionContext): Promise<void> {
  const sessionId = requireBlackjackSessionId(context);
  if (!sessionId) {
    return;
  }

  try {
    const session = await context.backend.dealBlackjack(
      sessionId,
      context.state.play.blackjackStagingBet,
    );
    applyBlackjackSessionSnapshot(context.state, session);
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to deal the blackjack hand.");
  }
}

export async function blackjackHit(context: PlayActionContext): Promise<void> {
  await applyBlackjackAction(context, "hit");
}

export async function blackjackStand(context: PlayActionContext): Promise<void> {
  await applyBlackjackAction(context, "stand");
}

export async function blackjackDouble(context: PlayActionContext): Promise<void> {
  await applyBlackjackAction(context, "double");
}

async function applyBlackjackAction(
  context: PlayActionContext,
  action: "hit" | "stand" | "double",
): Promise<void> {
  const sessionId = requireBlackjackSessionId(context);
  if (!sessionId) {
    return;
  }

  try {
    const session = await context.backend.actOnBlackjack(sessionId, action);
    applyBlackjackSessionSnapshot(context.state, session);
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to apply the blackjack action.");
  }
}

export async function blackjackMoonsRisk(
  context: PlayActionContext,
): Promise<void> {
  const sessionId = requireBlackjackSessionId(context);
  if (!sessionId) {
    return;
  }

  try {
    const session = await context.backend.applyBlackjackMoonsRisk(sessionId);
    applyBlackjackSessionSnapshot(context.state, session);
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to apply the moon risk.");
  }
}

export async function blackjackNextRound(
  context: PlayActionContext,
): Promise<void> {
  const sessionId = requireBlackjackSessionId(context);
  if (!sessionId) {
    return;
  }

  try {
    const session = await context.backend.nextBlackjackRound(sessionId);
    applyBlackjackSessionSnapshot(context.state, session);
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to advance the blackjack round.");
  }
}

export async function walkAwayFromBlackjack(
  context: PlayActionContext,
): Promise<void> {
  const sessionId = requireBlackjackSessionId(context);
  if (!sessionId) {
    return;
  }

  try {
    const run = await context.backend.leaveBlackjack(sessionId);
    applyRunSnapshot(context.state, run, mapPendingBuffs(run.pendingBuffs));
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to leave blackjack.");
  }
}

export async function blackjackExitVenueHome(
  context: PlayActionContext,
): Promise<void> {
  const sessionId = requireBlackjackSessionId(context);
  if (!sessionId) {
    return;
  }

  try {
    context.state.daySleepHudOpen = false;
    const bootstrap = await context.backend.exitBlackjackHome(sessionId);
    syncAppStateFromBackendBootstrap(context.state, bootstrap);
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to exit blackjack.");
  }
}

export async function openOffBooks(context: PlayActionContext): Promise<void> {
  if (!canUseLiveBackend(context)) {
    openPreviewRoute(context, getPlayRoute("off-books"));
    return;
  }

  try {
    const offBooks = await context.backend.getOffBooks();
    applyOffBooksSnapshot(context.state, offBooks);
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to load off-books jobs.");
  }
}

export async function runSelectedGig(
  context: PlayActionContext,
): Promise<void> {
  const jobId = context.state.play.offBooksBoard?.selectedId;
  if (!jobId) {
    return;
  }

  try {
    const response = await context.backend.runOffBooksJob(
      jobId,
      context.state.play.offBooksBoard?.tool ?? null,
    );
    applyOffBooksRunResponse(context.state, response);
    if (response.offBooks.lastSettlement) {
      context.recordBeat(
        `Off-books settled ${response.offBooks.lastSettlement.result}.`,
      );
    }
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to run the off-books job.");
  }
}

export async function prepareNextOffBooksJob(
  context: PlayActionContext,
): Promise<void> {
  try {
    const offBooks = await context.backend.refreshOffBooks();
    applyOffBooksSnapshot(context.state, offBooks);
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to refresh off-books jobs.");
  }
}

export function offBooksExitHome(context: PlayActionContext): void {
  context.state.play = createIntroPlayState(
    context.state.cash,
    context.state.play.pendingBuffs,
    context.state.play,
  );
  context.navigateToRoute(getPlayRoute("intro"));
  context.persistProgress();
}

export async function buyScratchCard(
  context: PlayActionContext,
): Promise<void> {
  const scratchLottery = context.state.play.scratchLottery;
  if (!scratchLottery?.selectedSku) {
    return;
  }

  try {
    const response = await context.backend.purchaseScratchCard(
      scratchLottery.selectedSku,
    );
    applyScratchCardPurchaseResponse(context.state, response);
    commitAndSyncRoute(context);
  } catch (error) {
    reportActionError(context, error, "Failed to purchase the scratch card.");
  }
}

export async function revealScratchCard(
  context: PlayActionContext,
  cardId: string,
  scratchRatio: number,
): Promise<void> {
  try {
    const response = await context.backend.revealScratchCard(
      cardId,
      scratchRatio,
    );
    applyScratchCardRevealResponse(context.state, response);
    persistAndRender(context);
  } catch (error) {
    reportActionError(context, error, "Failed to reveal the scratch card.");
  }
}

export async function settleScratchLotteryReward(
  context: PlayActionContext,
): Promise<void> {
  const activeCard = context.state.play.scratchLottery?.activeCard;
  if (!activeCard) {
    return;
  }

  const settleAttemptId =
    activeCard.settleAttemptId ?? nextIdempotencyKey("scratch-settle");
  activeCard.settleAttemptId = settleAttemptId;
  context.state.play.scratchLottery!.phase = "settlement";
  persistAndRender(context);

  try {
    const response = await context.backend.settleScratchCard(
      activeCard.cardId,
      settleAttemptId,
    );
    applyScratchCardSettleResponse(context.state, response);
    commitAndSyncRoute(context);
  } catch (error) {
    if (context.state.play.scratchLottery?.activeCard?.cardId === activeCard.cardId) {
      context.state.play.scratchLottery.activeCard.settleAttemptId = null;
      context.state.play.scratchLottery.phase = "result";
    }
    reportActionError(context, error, "Failed to settle the scratch card.");
  }
}
