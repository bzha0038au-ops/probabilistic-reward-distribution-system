import type {
  AppState,
  BlackjackRoundResult,
  HubEngagementState,
  MarketState,
  PendingBuff,
  PlayerNotification,
  ScratchLotteryState,
  ScratchSlot,
  SlotMachineState,
} from "./app-types";
import { createIntroPlayState, createPlayStateForStage } from "./state";
import type {
  TiktokBlackjackLobbyResponse,
  TiktokBlackjackSessionSnapshot,
  TiktokHomeBootstrap,
  TiktokHubEngagementSnapshot,
  TiktokMarketPurchaseResponse,
  TiktokMarketSnapshot,
  TiktokOffBooksRunResponse,
  TiktokOffBooksSnapshot,
  TiktokPendingBuff,
  TiktokRunSnapshot,
  TiktokScratchCardPurchaseResponse,
  TiktokScratchCardRevealResponse,
  TiktokScratchCardSettleResponse,
  TiktokScratchCardSnapshot,
  TiktokSlotSnapshot,
  TiktokSlotSpinSettleResponse,
  TiktokSlotSpinStartResponse,
  TiktokSpillJobRoundResponse,
  TiktokStorySnapshot,
  TiktokWalletSnapshot,
} from "@reward/shared-types/tiktok";

type HubOutcome = NonNullable<HubEngagementState["lastOutcome"]>;
type HubDrop = NonNullable<HubOutcome["drop"]>;

export function syncAppStateFromBackendBootstrap(
  state: AppState,
  bootstrap: TiktokHomeBootstrap,
): void {
  state.runtimeMode = "tiktok";
  state.runtimeMessage = "You're in. Good luck.";
  state.live.authStatus = "ready";
  state.live.sessionKind = "tiktok";
  state.live.authMessage = "Signed in.";
  state.live.dashboardMessage = "Your session is ready.";
  state.live.silentLoginCode = null;
  state.live.appToken = bootstrap.session.appToken ?? null;
  state.live.appUserId = bootstrap.player.appUserId;
  state.live.displayName = bootstrap.player.displayName ?? null;
  state.live.tiktokOpenId = bootstrap.player.tiktokOpenId;
  state.live.sessionExpiresAt = bootstrap.session.expiresAt ?? null;

  applyWalletSnapshot(state, bootstrap.wallets);
  applyStorySnapshot(state, bootstrap.story);
  applyHubEngagementSnapshot(state, bootstrap.hubEngagement);
  applyMarketSnapshot(state, bootstrap.market);
  const pendingBuffs = mapPendingBuffs(bootstrap.pendingBuffs);

  if (bootstrap.activeContext.kind === "run") {
    state.activeTab = "play";
    applyRunSnapshot(state, bootstrap.activeContext.run, pendingBuffs);
    return;
  }

  if (bootstrap.activeContext.kind === "off_books") {
    state.activeTab = "play";
    applyOffBooksSnapshot(state, bootstrap.activeContext.offBooks, pendingBuffs);
    return;
  }

  if (bootstrap.activeContext.kind === "blackjack") {
    state.activeTab = "play";
    applyBlackjackSessionSnapshot(
      state,
      bootstrap.activeContext.blackjack,
      pendingBuffs,
    );
    return;
  }

  if (bootstrap.activeContext.kind === "slot") {
    state.activeTab = "gatcha";
    state.play = createIntroPlayState(state.cash, pendingBuffs, state.play);
    state.gatchaSlot = syncSlotMachineState(
      state.gatchaSlot,
      bootstrap.wallets.slotCoins,
      bootstrap.activeContext.slot,
    );
    return;
  }

  if (bootstrap.activeContext.kind === "scratch_card") {
    state.activeTab = "play";
    applyScratchCardSnapshot(
      state,
      bootstrap.activeContext.scratchCard,
      pendingBuffs,
    );
    return;
  }

  state.activeTab = "play";
  state.play = createIntroPlayState(state.cash, pendingBuffs, state.play);
  state.gatchaSlot = syncSlotMachineState(
    state.gatchaSlot,
    bootstrap.wallets.slotCoins,
  );
}

export function applyWalletSnapshot(
  state: AppState,
  wallets: TiktokWalletSnapshot,
): void {
  state.cash = wallets.landingCash;
  if (state.play.stage === "intro") {
    state.play.scratchTotal = wallets.landingCash;
    state.play.rexStake = wallets.landingCash;
  }
  if (state.play.stage === "off-books") {
    state.play.scratchTotal = wallets.landingCash;
    state.play.blackjackRailChips = 0;
  }
  state.gatchaSlot = syncSlotMachineState(state.gatchaSlot, wallets.slotCoins);
}

export function applyStorySnapshot(
  state: AppState,
  story: TiktokStorySnapshot,
): void {
  state.runCount = story.runCount;
  state.bestTake = story.bestTake;
  state.lastEnding = story.lastEnding;
  state.storyDay = story.storyDay;
  state.storyDayJournal = story.storyDayJournal.map((entry) => ({
    endedDay: entry.endedDay,
  }));
  state.pendingPlayerNotifications = story.pendingPlayerNotifications.map(
    (notification) => ({
      type: notification.type as PlayerNotification["type"],
      messageKey: notification.messageKey,
      action: notification.action as PlayerNotification["action"],
    }),
  );
}

export function applyHubEngagementSnapshot(
  state: AppState,
  hubEngagement: TiktokHubEngagementSnapshot,
): void {
  state.hubEngagement = {
    freeSlotSpins: hubEngagement.freeSlotSpins,
    blackjackDoubleTokens: hubEngagement.blackjackDoubleTokens,
    highMultiplierTickets: hubEngagement.highMultiplierTickets,
    lastOutcome: hubEngagement.lastOutcome
      ? {
          result: hubEngagement.lastOutcome.result as HubOutcome["result"],
          reward: hubEngagement.lastOutcome.reward,
          multiplier: hubEngagement.lastOutcome.multiplier,
          drop: hubEngagement.lastOutcome.drop
            ? {
                kind: hubEngagement.lastOutcome.drop.kind as HubDrop["kind"],
                quantity: hubEngagement.lastOutcome.drop.quantity,
              }
            : undefined,
          npcLine: hubEngagement.lastOutcome.npcLine,
        }
      : null,
  };
}

export function applyMarketSnapshot(
  state: AppState,
  market: TiktokMarketSnapshot,
): void {
  state.market = {
    storyDay: market.storyDay,
    deals: market.deals.map((deal) => ({ ...deal })),
    takenDealIds: [...market.takenDealIds],
    lastResult: market.lastResult ? { ...market.lastResult } : null,
  } satisfies MarketState;
}

export function applyMarketPurchaseResponse(
  state: AppState,
  response: TiktokMarketPurchaseResponse,
): void {
  applyWalletSnapshot(state, response.wallets);
  applyMarketSnapshot(state, response.market);
  state.play.pendingBuffs = mapPendingBuffs(response.pendingBuffs);
}

export function applyRunSnapshot(
  state: AppState,
  run: TiktokRunSnapshot,
  pendingBuffs = state.play.pendingBuffs,
): void {
  const scenario = run.ticket.slots[2]?.kind === "bust" ? "bust" : "jackpot";
  const play = createPlayStateForStage(mapRunStageToPlayStage(run.stage), {
    runCount: Math.max(1, run.runCount),
    current: state.play,
    cash: state.cash,
    locale: state.locale,
  });

  play.runId = run.runId;
  play.stage = mapRunStageToPlayStage(run.stage);
  play.scenario = scenario;
  play.scratchTotal = run.scratchTotal;
  play.rexStake = run.rexStake;
  play.bossLoan = run.bossLoan ? { ...run.bossLoan } : null;
  play.pendingBuffs = pendingBuffs.map((buff) => ({ ...buff }));
  play.scratchLottery = null;
  play.slots = run.ticket.slots.map<ScratchSlot>((slot) => ({
    id: slot.id,
    revealed: slot.revealed,
    label: slot.label ?? defaultRunSlotLabel(slot.kind, slot.amount),
    kind: slot.kind ?? "cash",
    amount: slot.amount ?? 0,
  }));

  state.play = play;
}

export function applyScratchCardSnapshot(
  state: AppState,
  scratchCard: TiktokScratchCardSnapshot,
  pendingBuffs = state.play.pendingBuffs,
): void {
  const play = createPlayStateForStage("ticket", {
    runCount: Math.max(1, state.runCount),
    current: state.play,
    cash: state.cash,
    locale: state.locale,
  });

  play.runId = null;
  play.pendingBuffs = pendingBuffs.map((buff) => ({ ...buff }));
  play.scratchTotal = 0;
  play.slots = [];
  play.scratchLottery = {
    coins: scratchCard.coins,
    phase: mapScratchCardPhase(scratchCard),
    selectedSku: scratchCard.activeCard?.sku ?? play.scratchLottery?.selectedSku ?? "cheap",
    activeCard: scratchCard.activeCard
      ? {
          cardId: scratchCard.activeCard.cardId,
          sku: scratchCard.activeCard.sku,
          panelSymbols: scratchCard.activeCard.panelSymbols.map((symbol) => ({ ...symbol })),
          outcome: scratchCard.activeCard.result
            ? { ...scratchCard.activeCard.result }
            : null,
          settleAttemptId: null,
        }
      : null,
    scratchRatio:
      scratchCard.phase === "result" || scratchCard.phase === "reveal_pending" ? 1 : 0,
    history: scratchCard.history.map((row) => ({ ...row })),
  } satisfies ScratchLotteryState;

  state.play = play;
}

export function applyScratchCardPurchaseResponse(
  state: AppState,
  response: TiktokScratchCardPurchaseResponse,
): void {
  applyScratchCardSnapshot(state, response.scratchCard);
}

export function applyScratchCardRevealResponse(
  state: AppState,
  response: TiktokScratchCardRevealResponse,
): void {
  applyScratchCardSnapshot(state, response.scratchCard);
}

export function applyScratchCardSettleResponse(
  state: AppState,
  response: TiktokScratchCardSettleResponse,
): void {
  applyScratchCardSnapshot(state, response.scratchCard);
  applyHubEngagementSnapshot(state, response.hubEngagement);
}

export function applyOffBooksSnapshot(
  state: AppState,
  offBooks: TiktokOffBooksSnapshot,
  pendingBuffs = state.play.pendingBuffs,
): void {
  const play = createPlayStateForStage("off-books", {
    runCount: Math.max(1, state.runCount),
    current: state.play,
    cash: state.cash,
    locale: state.locale,
  });

  play.pendingBuffs = pendingBuffs.map((buff) => ({ ...buff }));
  play.scratchTotal = state.cash;
  play.blackjackRailChips = 0;
  play.offBooksPhase = offBooks.phase;
  play.offBooksBoard = {
    jobs: offBooks.jobs.map((job) => ({ ...job })),
    selectedId: offBooks.selectedId,
    tool: null,
  };
  play.offBooksJob =
    offBooks.selectedId !== null
      ? offBooks.jobs.find((job) => job.id === offBooks.selectedId) ?? null
      : null;
  play.offBooksLastSettlement = offBooks.lastSettlement
    ? {
        ...offBooks.lastSettlement,
      }
    : null;
  play.offBooksPsych = {
    luckNudge: 0,
    streakSuccesses: 0,
    heat: offBooks.heat,
  };

  state.play = play;
}

export function applyOffBooksRunResponse(
  state: AppState,
  response: TiktokOffBooksRunResponse,
): void {
  applyWalletSnapshot(state, response.wallets);
  applyOffBooksSnapshot(state, response.offBooks);
}

export function applySpillJobRoundResponse(
  state: AppState,
  response: TiktokSpillJobRoundResponse,
): void {
  applyWalletSnapshot(state, response.wallets);
  if (state.play.stage !== "spill-job") {
    return;
  }

  state.play.scratchTotal = response.wallets.runVault ?? state.play.scratchTotal;
  state.play.bossLoan = response.bossLoan ? { ...response.bossLoan } : null;
  state.play.spillJobLastSettlement = {
    result: response.result,
    multiplier: response.multiplier,
    finalReward: response.finalReward,
  };
  state.play.spillJobSettlementPending = false;
  state.play.spillJobSettleAttemptId = null;
  state.play.spillJobPendingMetrics = null;
}

export function applyBlackjackLobby(
  state: AppState,
  lobby: TiktokBlackjackLobbyResponse,
): void {
  const play = createPlayStateForStage("blackjack", {
    runCount: Math.max(1, Math.max(state.runCount, lobby.runCount)),
    current: state.play,
    cash: state.cash,
    locale: state.locale,
  });

  play.runId = state.play.runId;
  play.blackjackLobbyTables = lobby.tables.map((table) => ({ ...table }));
  play.blackjackSessionId = null;
  play.blackjackVenuePhase = "lobby";
  play.blackjackSelectedTableId = null;
  play.blackjackSeatedTableId = null;
  play.blackjackPendingBuyIn = 0;
  play.blackjackRailChips = 0;
  play.blackjackStagingBet = 0;
  play.blackjackTableSeats = [];
  play.blackjackDealerSeatId = null;
  play.blackjackActiveSeatId = null;
  play.blackjackFatePasses = lobby.fatePasses;
  play.scratchTotal = lobby.wallets.runVault ?? 0;
  play.rexStake = 0;
  state.runCount = lobby.runCount;
  state.storyDay = lobby.storyDay;
  applyWalletSnapshot(state, lobby.wallets);
  state.play = play;
}

export function cacheBlackjackLobbyMetadata(
  state: AppState,
  lobby: TiktokBlackjackLobbyResponse,
): void {
  applyWalletSnapshot(state, lobby.wallets);
  state.runCount = lobby.runCount;
  state.storyDay = lobby.storyDay;
  state.play.blackjackLobbyTables = lobby.tables.map((table) => ({ ...table }));
  state.play.blackjackFatePasses = lobby.fatePasses;
  if (state.play.stage === "blackjack") {
    state.play.scratchTotal = lobby.wallets.runVault ?? state.play.scratchTotal;
  }
}

export function applyBlackjackSessionSnapshot(
  state: AppState,
  blackjack: TiktokBlackjackSessionSnapshot,
  pendingBuffs = state.play.pendingBuffs,
): void {
  const play = createPlayStateForStage("blackjack", {
    runCount: Math.max(1, state.runCount),
    current: state.play,
    cash: state.cash,
    locale: state.locale,
  });

  play.runId = state.play.runId;
  play.pendingBuffs = pendingBuffs.map((buff) => ({ ...buff }));
  play.blackjackSessionId = blackjack.sessionId;
  play.blackjackVenuePhase = blackjack.venuePhase;
  play.blackjackPhase = blackjack.phase;
  play.blackjackSelectedTableId = blackjack.selectedTableId;
  play.blackjackSeatedTableId = blackjack.seatedTableId;
  play.blackjackPendingBuyIn = blackjack.pendingBuyIn;
  play.blackjackRailChips = blackjack.railChips;
  play.blackjackRailBeforeHand = blackjack.railChips;
  play.blackjackStagingBet = blackjack.stagingBet;
  play.blackjackDoubled = blackjack.doubled;
  play.blackjackRoundResult = blackjack.roundResult
    ? {
        ...blackjack.roundResult,
        sfx: blackjack.roundResult.sfx as BlackjackRoundResult["sfx"],
      }
    : null;
  play.blackjackPayoutMultiplier = blackjack.payoutMultiplier;
  play.blackjackLastNetGain = blackjack.lastNetGain;
  play.blackjackDoubleOfferAvailable = blackjack.doubleOfferAvailable;
  play.blackjackFatePasses = blackjack.fatePasses;
  play.blackjackDealerSeatId = blackjack.dealerSeatId;
  play.blackjackActiveSeatId = blackjack.activeSeatId;
  play.blackjackTableSeats = blackjack.npcSeats.map((seat) => ({
    ...seat,
    cards: seat.cards.map((card) => ({ ...card })),
  }));
  play.yoyoCards = blackjack.playerHand.map((card) => ({ ...card }));
  play.rexCards = blackjack.dealerHand.map((card) => ({ ...card }));
  play.rexStake = blackjack.rexStake;
  play.scratchTotal = blackjack.scratchTotal;

  if (blackjack.hubEngagement) {
    applyHubEngagementSnapshot(state, blackjack.hubEngagement);
  }

  state.play = play;
}

export function applySlotSpinStartResponse(
  state: AppState,
  response: TiktokSlotSpinStartResponse,
): void {
  if (response.slot.usedFreeSpin) {
    state.hubEngagement.freeSlotSpins = Math.max(
      0,
      state.hubEngagement.freeSlotSpins - 1,
    );
  }

  state.gatchaSlot = {
    ...state.gatchaSlot,
    phase: "spinning",
    coins: response.slot.coins,
    bet: response.slot.bet,
    spinId: response.slot.spinId,
    lockedSymbols: [...response.slot.lockedSymbols],
    lockedTier: response.slot.lockedTier,
    committedBet: response.slot.committedBet,
    pendingPayoutCoins: response.slot.pendingPayoutCoins,
    reelsSpinning: true,
    reelsStoppedMask: [false, false, false],
    toastError: null,
    history: response.slot.history.map((row) => ({ ...row })),
  };
}

export function applySlotSpinSettleResponse(
  state: AppState,
  response: TiktokSlotSpinSettleResponse,
): void {
  state.gatchaSlot = syncSlotMachineState(
    state.gatchaSlot,
    response.slot.coins,
    response.slot,
  );
  applyHubEngagementSnapshot(state, response.hubEngagement);
}

export function syncSlotMachineState(
  current: SlotMachineState,
  coins: number,
  slot?: TiktokSlotSnapshot,
): SlotMachineState {
  const history = slot?.history ? [...slot.history] : current.history;
  const displaySymbols = history[0]?.symbols ?? current.displaySymbols;

  return {
    ...current,
    phase: slot?.phase ?? "ready",
    coins,
    bet: slot?.bet ?? current.bet,
    spinId: null,
    lockedSymbols: null,
    lockedTier: null,
    committedBet: null,
    pendingPayoutCoins: 0,
    displaySymbols,
    reelsSpinning: slot?.phase === "spinning",
    reelsStoppedMask:
      slot?.phase === "spinning" ? [false, false, false] : [true, true, true],
    toastError: null,
    settledSpinIds: history.map((row) => row.spinId),
    history,
  };
}

export function mapPendingBuffs(
  pendingBuffs: readonly TiktokPendingBuff[],
): PendingBuff[] {
  return pendingBuffs.map<PendingBuff>((buff) => ({
    id: buff.id,
    kind: buff.kind,
    consumesOn: buff.consumesOn,
  }));
}

function mapRunStageToPlayStage(stage: TiktokRunSnapshot["stage"]) {
  switch (stage) {
    case "ticket":
    case "decision":
    case "ticket-final":
    case "bust":
    case "ticket-win":
    case "walk-away":
      return stage;
  }
}

function mapScratchCardPhase(
  scratchCard: TiktokScratchCardSnapshot,
): ScratchLotteryState["phase"] {
  if (scratchCard.phase === "result") {
    return "result";
  }
  if (scratchCard.phase === "purchase_pending") {
    return "purchase_pending";
  }
  if (scratchCard.phase === "card_ready") {
    return "card_ready";
  }
  if (scratchCard.phase === "scratching") {
    return "scratching";
  }
  if (scratchCard.phase === "reveal_pending") {
    return "reveal_pending";
  }
  return "shop";
}

function defaultRunSlotLabel(
  kind: TiktokRunSnapshot["ticket"]["slots"][number]["kind"],
  amount: number | null,
) {
  if (kind === "multiplier" && amount !== null) {
    return `x${amount}`;
  }
  if (kind === "cash" && amount !== null) {
    return `+$${amount}`;
  }
  if (kind === "bust") {
    return "NOTHING";
  }
  return "???";
}
