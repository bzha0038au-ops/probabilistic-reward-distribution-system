import type { AppRoute, AppState, BlackjackRouteSegment, OffBooksRouteSegment, PlayStage } from "../app-types";
import { getBlackjackTable } from "../blackjack/tables";
import { getPlayRouteFromState, offBooksRouteSegmentFromPlay, scratchLotteryRouteSegmentFromPlay } from "../routes";
import { getScratchLotteryPattern, rollLockedScratchOutcome } from "../scratch-lottery-logic";
import { buildNpcSeatRoster, createMarketState, createPlayStateForStage, initialDealerSeatId } from "../state";

interface PlayStateControllerOptions {
  state: AppState;
}

export interface PlayStateController {
  getFallbackStage: () => PlayStage;
  getCurrentRoute: () => AppRoute;
  applyRoute: (route: AppRoute) => void;
}

function hydrateBlackjackTablePreview(state: AppState): void {
  if (state.play.stage !== "blackjack") {
    return;
  }
  const tableMeta = state.play.blackjackLobbyTables[0];
  if (!tableMeta) {
    return;
  }
  const table = getBlackjackTable(tableMeta.id);
  const bankroll = Math.max(0, state.play.scratchTotal + state.play.blackjackRailChips);
  const rail = Math.max(table.minBuyIn, Math.min(table.maxBuyIn, bankroll));
  const vault = Math.max(0, bankroll - rail);

  state.play.blackjackVenuePhase = "seated";
  state.play.blackjackSessionId = state.play.blackjackSessionId ?? `preview-${table.id}`;
  state.play.blackjackSelectedTableId = table.id;
  state.play.blackjackSeatedTableId = table.id;
  state.play.blackjackPendingBuyIn = rail;
  state.play.blackjackRailChips = rail;
  state.play.blackjackRailBeforeHand = rail;
  state.play.blackjackPhase = "betting";
  state.play.blackjackStagingBet = Math.max(table.minBet, Math.min(table.maxBet, table.minBet));
  state.play.blackjackDoubled = false;
  state.play.blackjackRoundResult = null;
  state.play.blackjackDealerSeatId = initialDealerSeatId(table);
  state.play.blackjackActiveSeatId = null;
  state.play.blackjackTableSeats = buildNpcSeatRoster(table);
  state.play.rexCards = [];
  state.play.yoyoCards = [];
  state.play.rexStake = 0;
  state.play.scratchTotal = vault;
}

function hydrateScratchActiveCardPreview(state: AppState): void {
  if (state.play.stage !== "ticket" || !state.play.scratchLottery) {
    return;
  }
  const scratch = state.play.scratchLottery;
  const sku = scratch.selectedSku ?? "cheap";
  const cardId = scratch.activeCard?.cardId ?? `preview-${sku}-${Math.max(1, state.runCount)}`;
  const outcome = rollLockedScratchOutcome(sku, cardId);

  scratch.selectedSku = sku;
  scratch.phase = "card_ready";
  scratch.scratchRatio = 0;
  scratch.activeCard = {
    cardId,
    sku,
    panelSymbols: getScratchLotteryPattern(outcome, cardId),
    outcome,
    settleAttemptId: null,
  };
}

export function createPlayStateController(options: PlayStateControllerOptions): PlayStateController {
  const { state } = options;

  return {
    getFallbackStage: () => state.play.stage,
    getCurrentRoute: () => {
      if (state.activeTab === "privacy-policy") {
        return {
          tab: "privacy-policy",
          legalDocumentTab: state.legalDocumentTab ?? "privacy-policy",
        };
      }

      return state.activeTab !== "play" ? { tab: state.activeTab } : getPlayRouteFromState(state.play);
    },
    applyRoute: (route) => {
      state.activeTab = route.tab;

      if (route.tab === "privacy-policy") {
        state.legalDocumentTab = route.legalDocumentTab ?? "privacy-policy";
      }

      if (state.market.storyDay !== state.storyDay) {
        state.market = createMarketState(state.storyDay);
      }

      if (route.tab !== "play") {
        return;
      }

      const targetStage = route.stage ?? state.play.stage;
      if (state.play.stage !== targetStage) {
        state.play = createPlayStateForStage(targetStage, {
          runCount: state.runCount,
          current: state.play,
          cash: state.cash,
          locale: state.locale,
        });
      }

      if (state.play.stage !== targetStage) {
        return;
      }

      if (targetStage === "blackjack") {
        const wantSeg: BlackjackRouteSegment = route.blackjackSegment ?? "hall";
        const actualSeg: BlackjackRouteSegment =
          state.play.blackjackVenuePhase === "seated" ? "table" : "hall";
        if (wantSeg === "table" && actualSeg !== "table") {
          hydrateBlackjackTablePreview(state);
          return;
        }
        if (wantSeg !== actualSeg) {
          /** Hash/state mismatch stays on game state; router rewrites canonical hash. */
          return;
        }
      }

      if (targetStage === "ticket" && state.play.scratchLottery) {
        if (route.scratchLotterySegment !== undefined) {
          const actualSeg = scratchLotteryRouteSegmentFromPlay(state.play);
          if (route.scratchLotterySegment === "scratch-active-card" && actualSeg !== "scratch-active-card") {
            hydrateScratchActiveCardPreview(state);
            return;
          }
          if (route.scratchLotterySegment !== actualSeg) {
            return;
          }
        }
      }

      if (targetStage === "off-books") {
        const wantSeg: OffBooksRouteSegment = route.offBooksSegment ?? "board";
        const actualSeg = offBooksRouteSegmentFromPlay(state.play);
        if (wantSeg === actualSeg) {
          return;
        }

        if (wantSeg === "board") {
          state.play.offBooksPhase = "board";
          return;
        }

        let selectedId = state.play.offBooksBoard?.selectedId ?? null;
        if (state.play.offBooksJob === null && selectedId === null) {
          const seededJob = state.play.offBooksBoard?.jobs[1] ?? state.play.offBooksBoard?.jobs[0] ?? null;
          if (seededJob) {
            state.play.offBooksBoard!.selectedId = seededJob.id;
            state.play.offBooksJob = { ...seededJob };
            selectedId = seededJob.id;
          }
        }

        if (state.play.offBooksJob === null && selectedId) {
          state.play.offBooksJob =
            state.play.offBooksBoard?.jobs.find((job) => job.id === selectedId) ?? null;
        }

        if (state.play.offBooksLastSettlement !== null) {
          state.play.offBooksPhase = "settled";
          return;
        }

        if (state.play.offBooksJob !== null || selectedId != null) {
          state.play.offBooksPhase = "review";
        }
      }
    },
  };
}
