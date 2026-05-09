import type { AppState } from "../app-types";
import { getScratchableSlot, getShellDisplayBalance } from "../state";
import { createMarketState } from "../state/market-state";

interface TestingWindow extends Window {
  render_game_to_text?: () => string;
  advanceTime?: (ms: number) => void;
  market?: {
    rerollDay: () => string;
  };
}

interface TestingControllerOptions {
  state: AppState;
  getCurrentRouteHash: () => string;
  render: () => void;
}

export function syncTestingHooks(options: TestingControllerOptions): void {
  const gameWindow = window as TestingWindow;

  gameWindow.render_game_to_text = () =>
    JSON.stringify({
      origin: "top-left, x rightwards, y downwards",
      route: window.location.hash || options.getCurrentRouteHash(),
      activeTab: options.state.activeTab,
      stage: options.state.play.stage,
      cash: options.state.cash,
      storyDay: options.state.storyDay,
      scratchTotal: options.state.play.scratchTotal,
      displayCash: getShellDisplayBalance(options.state),
      pendingBuffs: options.state.play.pendingBuffs.map((buff) => buff.kind),
      market: {
        dealIds: options.state.market.deals.map((deal) => deal.id),
        takenDealIds: options.state.market.takenDealIds,
        lastResultDealId: options.state.market.lastResult?.dealId ?? null,
      },
      scratchableSlot: getScratchableSlot(options.state.play)?.id ?? null,
      revealedSlots: options.state.play.slots.filter((slot) => slot.revealed).map((slot) => slot.id),
      runCount: options.state.runCount,
      live: {
        authStatus: options.state.live.authStatus,
        sessionKind: options.state.live.sessionKind,
        authMessage: options.state.live.authMessage,
        dashboardMessage: options.state.live.dashboardMessage,
        hasBackendToken: Boolean(options.state.live.appToken),
      },
    });

  gameWindow.advanceTime = () => {
    options.render();
  };

  gameWindow.market = {
    rerollDay: () => {
      options.state.storyDay += 1;
      options.state.market = createMarketState(options.state.storyDay);
      options.render();
      return JSON.stringify({
        storyDay: options.state.storyDay,
        deals: options.state.market.deals.map((deal) => deal.id),
      });
    },
  };
}
