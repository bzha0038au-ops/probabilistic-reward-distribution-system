import type { AppState } from "../app-types";
import blackjackTableBg from "../assets/blackjack-table-bg.png";
import { getShellDisplayBalance } from "../state";
import { renderLandingIntroView } from "./landing-intro-view";
import { renderAppShell } from "./layout";
import { renderAchievementView } from "./achievement-view";
import { renderGatchaView, resolveGatchaToastMessage } from "./gatcha-view";
import { renderNotificationsView } from "./notifications-view";
import { renderPendingBuffRibbon, renderPlayView } from "./play-view";
import { renderPlayerNotificationStrip } from "./player-notification-strip";
import { renderProfileView } from "./profile-view";
import { renderPrivacyPolicyView } from "./privacy-policy-view";
import { renderMarketView } from "./market-view";
import { renderStoryView } from "./story-view";
import { getDaySleepActionKind } from "../day-sleep-hud-state";

interface RenderAppOptions {
  state: AppState;
}

function renderOffBooksHeatMeter(state: AppState): string {
  if (state.activeTab !== "play" || state.play.stage !== "off-books") {
    return "";
  }
  return "";
}

export function renderApp(options: RenderAppOptions): string {
  const { state } = options;
  const displayCash = getShellDisplayBalance(state);
  const blackjackTableScreen =
    state.activeTab === "play" &&
    state.play.stage === "blackjack" &&
    state.play.blackjackVenuePhase === "seated";
  const scratchActiveCardScreen =
    state.activeTab === "play" &&
    state.play.stage === "ticket" &&
    Boolean(state.play.scratchLottery?.activeCard);
  const scratchActiveCardStaticScreen =
    scratchActiveCardScreen &&
    state.play.scratchLottery?.phase !== "result" &&
    state.play.scratchLottery?.phase !== "settlement";
  const spillJobScreen =
    state.activeTab === "play" &&
    state.play.stage === "spill-job";
  let screenMarkup =
    state.activeTab === "play" && state.play.stage === "intro"
      ? renderLandingIntroView({
          state,
          locale: state.locale,
        })
      : renderPlayView(state.play, state.live, state.locale);

  if (state.activeTab === "story") {
    screenMarkup = renderStoryView(state.locale);
  } else if (state.activeTab === "privacy-policy") {
    screenMarkup = renderPrivacyPolicyView({
      locale: state.locale,
      activeDocument: state.legalDocumentTab ?? "privacy-policy",
    });
  } else if (state.activeTab === "achievement") {
    screenMarkup = renderAchievementView({
      bestTake: state.bestTake,
      runCount: state.runCount,
      storyDay: state.storyDay,
      badgesOpen: state.achievementBadgesOpen,
      locale: state.locale,
    });
  } else if (state.activeTab === "notifications") {
    screenMarkup = renderNotificationsView({
      locale: state.locale,
      storyDayJournal: state.storyDayJournal,
    });
  } else if (state.activeTab === "gatcha") {
    screenMarkup = renderGatchaView({
      slot: state.gatchaSlot,
      locale: state.locale,
      freeSlotSpins: state.hubEngagement.freeSlotSpins,
      gameplayReady: state.live.authStatus === "ready",
      cash: state.cash,
    });
  } else if (state.activeTab === "profile") {
    screenMarkup = renderProfileView({
      runCount: state.runCount,
      live: state.live,
      bestTake: state.bestTake,
      cash: state.cash,
      lastEnding: state.lastEnding,
      locale: state.locale,
      storyDay: state.storyDay,
      storyDayJournal: state.storyDayJournal,
    });
  } else if (state.activeTab === "market") {
    screenMarkup = renderMarketView({
      state,
      locale: state.locale,
    });
  }

  if (state.activeTab === "play" && state.play.stage !== "intro") {
    screenMarkup = `${renderPendingBuffRibbon(state.play, state.locale)}${screenMarkup}`;
  }

  const wakeStrip = renderPlayerNotificationStrip(state.locale, state.pendingPlayerNotifications);
  screenMarkup = `${wakeStrip}${screenMarkup}`;
  const secondaryToastMessage =
    state.activeTab === "gatcha"
      ? resolveGatchaToastMessage(
          state.gatchaSlot,
          state.live.authStatus === "ready",
          state.live.dashboardMessage,
        )
      : null;

  return renderAppShell({
    activeTab: state.activeTab,
    playStage: state.play.stage,
    displayCash,
    screenMarkup,
    toastMessage: state.toastMessage,
    secondaryToastMessage,
    locale: state.locale,
    screenClassName: blackjackTableScreen
      ? "screen--blackjack-table"
      : spillJobScreen
        ? "screen--spill-job"
      : scratchActiveCardScreen
        ? `screen--scratch-active-card${scratchActiveCardStaticScreen ? " screen--scratch-active-card-static" : ""}`
        : undefined,
    screenStyle: blackjackTableScreen ? `--screen-bg-image:url('${blackjackTableBg}')` : undefined,
    immersive: state.activeTab === "play" && state.play.stage === "intro",
    blackjackResultGlow:
      state.play.stage === "blackjack" && state.play.blackjackPhase === "result",
    uiSoundMuted: state.uiSoundMuted,
    storyDay: state.storyDay,
    daySleepHudOpen: state.daySleepHudOpen,
    daySleepEnabled: getDaySleepActionKind(state.play) !== null,
    suppressDayHud: spillJobScreen,
    extraTopRight: renderOffBooksHeatMeter(state),
  });
}
