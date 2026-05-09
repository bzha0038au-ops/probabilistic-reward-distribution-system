import type {
  AppRoute,
  AppState,
  BlackjackTableId,
  LegalDocumentTab,
  ScamIntensity,
  ScratchLotterySku,
  SkillId,
} from "../app-types";
import type { PlayActionContext } from "../actions";
import {
  adjustBlackjackBet,
  armSpillJobSkill,
  backToBoard,
  blackjackAdjustPendingBuy,
  blackjackCancelEntry,
  blackjackConfirmSeat,
  blackjackDeal,
  blackjackDouble,
  blackjackExitVenueHome,
  blackjackHit,
  blackjackMaxPendingBuy,
  blackjackMoonsRisk,
  blackjackNextRound,
  blackjackSelectTable,
  blackjackStand,
  buyScratchCard,
  cashOut,
  chooseTool,
  continueTicket,
  faceRex,
  maxBlackjackBet,
  nextSpillJobRound,
  offBooksExitHome,
  openMarket,
  openOffBooks,
  playAgain,
  pickGig,
  prepareNextOffBooksJob,
  purchaseMarketDeal,
  resetToIntro,
  restartSpillJobSession,
  runSelectedGig,
  selectSpillJobIntensity,
  selectScratchSku,
  beginSpillJobShuffle,
  commitSpillJobNpcGuess,
  settleScratchLotteryReward,
  startBlackjack,
  startRun,
  takeBossLoan,
  retrySpillJobSettlement,
  walkAwayFromSpillJob,
  walkAwayFromBlackjack,
} from "../actions";
import { tr } from "../i18n";
import {
  ensureUiAudio,
  playUiPrimary,
  playUiSpin,
  playUiTab,
  playUiTap,
  playUiTick,
  playUiWin,
  setUiSoundMuted,
} from "../audio/ui-sounds";
import { playLandingEntryTransition } from "../phaser/landing-entry-transition";
import {
  applyMaxBet,
  bumpBet,
  cancelSlotTimers,
  canSpin,
  enqueueSlotSpin,
  settleCurrentSpin,
} from "../slot-machine/flow";
import { isMarketDealId } from "../state";
import { getPlayRoute, getPlayRouteFromState, isAppTab } from "../routes";
import { getDaySleepActionKind } from "../day-sleep-hud-state";

function parseBlackjackTableId(raw: string | undefined): BlackjackTableId | null {
  if (raw === "alley" || raw === "middeck" || raw === "penthouse") {
    return raw;
  }

  return null;
}

function isLegalDocumentTab(value: string | undefined): value is LegalDocumentTab {
  return value === "privacy-policy" || value === "terms-of-service";
}

const SPILL_JOB_INTENSITIES: readonly ScamIntensity[] = ["honest", "slight", "aggressive", "impossible"];
const SPILL_JOB_SKILLS: readonly SkillId[] = ["shadow-swap", "palm-trick", "last-pour"];

function isScamIntensity(value: string | undefined): value is ScamIntensity {
  return typeof value === "string" && SPILL_JOB_INTENSITIES.includes(value as ScamIntensity);
}

function isSkillId(value: string | undefined): value is SkillId {
  return typeof value === "string" && SPILL_JOB_SKILLS.includes(value as SkillId);
}

interface InteractionControllerOptions {
  appRoot: HTMLDivElement;
  state: AppState;
  getActionContext: () => PlayActionContext;
  navigateToRoute: (route: AppRoute) => void;
  render: () => void;
}

const SLOT_ARM_COMMIT_RATIO = 0.82;
/** Right-side runway reserved for ›› cues + finger clearance inside the pill track */
const SLOT_ARM_TRACK_RIGHT_GUTTER_PX = 44;
const UI_TOAST_MS = 2200;
const DAY_HUD_ACHIEVEMENT_STAGE_MS = 380;
const DAY_HUD_ALERTS_STAGE_MS = 660;

interface GatchaArmDrag {
  pointerId: number;
  thumb: HTMLElement;
  startClientX: number;
  originDx: number;
  maxDx: number;
  lastDx: number;
  lastLeanSign: number;
}

let gatchaArmDrag: GatchaArmDrag | null = null;
let uiToastTimer: number | null = null;
let dayHudAchievementStageTimer: number | null = null;
let dayHudAlertsStageTimer: number | null = null;

function clearDayHudStageTimers(): void {
  if (dayHudAchievementStageTimer !== null) {
    window.clearTimeout(dayHudAchievementStageTimer);
    dayHudAchievementStageTimer = null;
  }

  if (dayHudAlertsStageTimer !== null) {
    window.clearTimeout(dayHudAlertsStageTimer);
    dayHudAlertsStageTimer = null;
  }
}

function applyDaySleepHudDomState(appRoot: HTMLElement, open: boolean): boolean {
  const root = appRoot.querySelector<HTMLElement>("[data-day-sleep-root]");
  const orb = appRoot.querySelector<HTMLElement>('[data-action="toggle-day-sleep-hud"]');
  const fan = appRoot.querySelector<HTMLElement>(".day-sleep-hud__fan");
  const fanButtons = Array.from(
    appRoot.querySelectorAll<HTMLElement>("[data-day-hud-fan-btn]"),
  );

  if (!root || !orb || !fan) {
    return false;
  }

  clearDayHudStageTimers();
  root.classList.toggle("day-sleep-hud--open", open);
  root.classList.remove("day-sleep-hud--achievement-visible", "day-sleep-hud--alerts-visible");
  orb.setAttribute("aria-expanded", String(open));
  fan.setAttribute("aria-hidden", String(!open));

  for (const button of fanButtons) {
    button.setAttribute("aria-hidden", String(!open));
    if (open) {
      button.removeAttribute("tabindex");
    } else {
      button.setAttribute("tabindex", "-1");
    }
  }

  if (open) {
    dayHudAchievementStageTimer = window.setTimeout(() => {
      root.classList.add("day-sleep-hud--achievement-visible");
      dayHudAchievementStageTimer = null;
    }, DAY_HUD_ACHIEVEMENT_STAGE_MS);

    dayHudAlertsStageTimer = window.setTimeout(() => {
      root.classList.add("day-sleep-hud--alerts-visible");
      dayHudAlertsStageTimer = null;
    }, DAY_HUD_ALERTS_STAGE_MS);
  }

  return true;
}

function showUiToast(options: InteractionControllerOptions, message: string): void {
  options.state.toastMessage = message;
  options.render();
  if (uiToastTimer !== null) {
    window.clearTimeout(uiToastTimer);
  }
  uiToastTimer = window.setTimeout(() => {
    options.state.toastMessage = null;
    options.render();
    uiToastTimer = null;
  }, UI_TOAST_MS);
}

function authBlockedToast(options: InteractionControllerOptions): string {
  if (options.state.live.authStatus === "error") {
    return options.state.live.dashboardMessage || options.state.live.authMessage || "Please try again.";
  }

  return options.state.live.authMessage || options.state.live.dashboardMessage || "Signing you in...";
}

function blockIfAuthNotReady(options: InteractionControllerOptions): boolean {
  if (options.state.live.authStatus === "ready") {
    return false;
  }

  showUiToast(options, authBlockedToast(options));
  return true;
}

function blockIfBackendSessionMissing(options: InteractionControllerOptions): boolean {
  if (options.state.live.appToken?.trim()) {
    return false;
  }

  showUiToast(options, tr(options.state.locale, "scratchNeedsLiveSession"));
  return true;
}

function readThumbTranslateX(thumb: HTMLElement): number {
  const t = getComputedStyle(thumb).transform;
  if (t === "none" || t === "") {
    return 0;
  }

  try {
    return new DOMMatrixReadOnly(t).m41;
  } catch {
    return 0;
  }
}

function measureArmMaxDx(track: HTMLElement, thumb: HTMLElement): number {
  const pl = Number.parseFloat(getComputedStyle(track).paddingLeft) || 0;
  return Math.max(0, track.clientWidth - pl - SLOT_ARM_TRACK_RIGHT_GUTTER_PX - thumb.offsetWidth);
}

function setGatchaThumbLean(thumb: HTMLElement, direction: number, intensity: number): void {
  const clampedIntensity = Math.max(0, Math.min(1, intensity));
  const clampedDirection = Math.max(-1, Math.min(1, direction));
  thumb.style.setProperty("--slot-joy-knob-shift-x", `${clampedDirection * clampedIntensity * 18}px`);
  thumb.style.setProperty("--slot-joy-knob-shift-y", `${-clampedIntensity * 8}px`);
  thumb.style.setProperty("--slot-joy-base-shift-x", `${clampedDirection * clampedIntensity * 6}px`);
  thumb.style.setProperty("--slot-joy-shadow-shift-x", `${clampedDirection * clampedIntensity * 10}px`);
  thumb.style.setProperty("--slot-joy-base-rotate", `${clampedDirection * clampedIntensity * 9}deg`);
  thumb.style.setProperty("--slot-joy-shadow-rotate", `${clampedDirection * clampedIntensity * 13}deg`);
  thumb.style.setProperty("--slot-joy-knob-rotate", `${clampedDirection * clampedIntensity * 22}deg`);
}

function resetGatchaThumbLean(thumb: HTMLElement): void {
  thumb.style.removeProperty("--slot-joy-knob-shift-x");
  thumb.style.removeProperty("--slot-joy-knob-shift-y");
  thumb.style.removeProperty("--slot-joy-base-shift-x");
  thumb.style.removeProperty("--slot-joy-shadow-shift-x");
  thumb.style.removeProperty("--slot-joy-base-rotate");
  thumb.style.removeProperty("--slot-joy-shadow-rotate");
  thumb.style.removeProperty("--slot-joy-knob-rotate");
}

function bindGatchaArmDrag(options: InteractionControllerOptions): void {
  const pointerMove = (e: PointerEvent): void => {
    if (!gatchaArmDrag || e.pointerId !== gatchaArmDrag.pointerId) {
      return;
    }

    const d = gatchaArmDrag;
    const dx = e.clientX - d.startClientX + d.originDx;
    const clamped = Math.max(0, Math.min(d.maxDx, dx));
    const deltaDx = clamped - d.lastDx;
    if (Math.abs(deltaDx) > 0.2) {
      d.lastLeanSign = Math.sign(deltaDx);
    }
    d.lastDx = clamped;
    const pct = d.maxDx > 0 ? Math.round((clamped / d.maxDx) * 100) : 0;
    const progress = d.maxDx > 0 ? clamped / d.maxDx : 0;
    const leanIntensity = Math.min(1, Math.max(Math.abs(deltaDx) / 6, progress * 0.9));
    const wrapRotate = d.lastLeanSign * leanIntensity * 8;
    d.thumb.style.transform = `translate3d(${clamped}px, -50%, 0) rotate(${wrapRotate}deg)`;
    d.thumb.setAttribute("aria-valuenow", String(pct));
    setGatchaThumbLean(d.thumb, d.lastLeanSign, leanIntensity);
  };

  const pointerEnd = (e: PointerEvent): void => {
    if (!gatchaArmDrag || e.pointerId !== gatchaArmDrag.pointerId) {
      return;
    }

    const d = gatchaArmDrag;

    try {
      d.thumb.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore doubly-released captures */
    }

    d.thumb.classList.remove("slot-machine__arm-thumb--dragging");
    document.removeEventListener("pointermove", pointerMove);
    document.removeEventListener("pointerup", pointerEnd);
    document.removeEventListener("pointercancel", pointerEnd);

    const committed = d.maxDx > 0 && d.lastDx / d.maxDx >= SLOT_ARM_COMMIT_RATIO;
    const thumb = d.thumb;
    gatchaArmDrag = null;

    if (committed) {
      playUiSpin();
      void enqueueSlotSpin({
        context: options.getActionContext(),
        state: options.state,
        render: options.render,
      });
    }

    thumb.style.transform = "";
    thumb.setAttribute("aria-valuenow", "0");
    resetGatchaThumbLean(thumb);
  };

  options.appRoot.addEventListener(
    "pointerdown",
    (e: PointerEvent): void => {
      if (e.pointerType === "mouse" && e.button !== 0) {
        return;
      }

      const state = options.state;
      if (state.activeTab !== "gatcha") {
        return;
      }

      const thumb =
        e.target instanceof Element ? (e.target.closest(".slot-machine__arm-thumb") as HTMLElement | null) : null;
      if (thumb === null) {
        return;
      }

      const arm = thumb.closest(".slot-machine__arm");
      if (
        arm?.classList.contains("slot-machine__arm--disabled") ||
        arm?.getAttribute("aria-disabled") === "true"
      ) {
        return;
      }

      const slotMachine = state.gatchaSlot;
      if (
        !canSpin(slotMachine, state.hubEngagement.freeSlotSpins) ||
        (slotMachine.phase !== "ready" && slotMachine.phase !== "next_spin")
      ) {
        return;
      }

      const trackRaw = thumb.closest(".slot-machine__arm-track");
      if (!(trackRaw instanceof HTMLElement) || gatchaArmDrag) {
        return;
      }

      e.preventDefault();
      ensureUiAudio();

      thumb.setPointerCapture(e.pointerId);
      const maxDx = measureArmMaxDx(trackRaw, thumb);
      const originDx = readThumbTranslateX(thumb);
      thumb.classList.add("slot-machine__arm-thumb--dragging");

      gatchaArmDrag = {
        pointerId: e.pointerId,
        thumb,
        startClientX: e.clientX,
        originDx,
        maxDx,
        lastDx: originDx,
        lastLeanSign: 0,
      };

      document.addEventListener("pointermove", pointerMove);
      document.addEventListener("pointerup", pointerEnd);
      document.addEventListener("pointercancel", pointerEnd);
    },
    true,
  );
}

export function bindInteractionController(options: InteractionControllerOptions): void {
  options.appRoot.addEventListener("click", (event) => {
    ensureUiAudio();
    const target = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-action]");
    const action = target?.dataset.action;

    if (!action) {
      return;
    }

    if (action === "toggle-ui-sound") {
      const actionContext = options.getActionContext();
      actionContext.state.uiSoundMuted = !actionContext.state.uiSoundMuted;
      setUiSoundMuted(actionContext.state.uiSoundMuted);
      actionContext.persistProgress();
      options.render();
      return;
    }

    if (action === "toggle-day-sleep-hud") {
      playUiTap();
      options.state.daySleepHudOpen = !options.state.daySleepHudOpen;
      if (!applyDaySleepHudDomState(options.appRoot, options.state.daySleepHudOpen)) {
        options.render();
      }
      return;
    }

    if (action === "sleep-day") {
      const actionKind = getDaySleepActionKind(options.state.play);
      if (!actionKind) {
        return;
      }

      playUiPrimary();
      options.state.daySleepHudOpen = false;
      const actionContext = options.getActionContext();
      if (actionKind === "blackjack-exit-home") {
        void blackjackExitVenueHome(actionContext);
        return;
      }

      void playAgain(actionContext);
      return;
    }

    if (action === "achievement-badges-toggle" && options.state.activeTab === "achievement") {
      playUiTap();
      options.state.achievementBadgesOpen = !options.state.achievementBadgesOpen;

      const panel = options.appRoot.querySelector<HTMLElement>(".achievement-badges__collapsible");
      const trigger = options.appRoot.querySelector<HTMLButtonElement>(".achievement-badges__drawer-btn");
      if (panel && trigger) {
        panel.classList.toggle("achievement-badges__collapsible--open", options.state.achievementBadgesOpen);
        trigger.setAttribute("aria-expanded", String(options.state.achievementBadgesOpen));
        panel.setAttribute("aria-hidden", String(!options.state.achievementBadgesOpen));
        const label = trigger.querySelector<HTMLElement>(".achievement-badges__drawer-btn-text");
        if (label) {
          label.textContent = options.state.achievementBadgesOpen
            ? tr(options.state.locale, "achievementCollapse")
            : tr(options.state.locale, "achievementExpand");
        }
      } else {
        options.render();
      }
      return;
    }

    if (action === "set-legal-document-tab" && options.state.activeTab === "privacy-policy") {
      const nextDoc = target.dataset.legalDocumentTab;
      if (!isLegalDocumentTab(nextDoc) || options.state.legalDocumentTab === nextDoc) {
        return;
      }

      playUiTap();
      options.navigateToRoute({
        tab: "privacy-policy",
        legalDocumentTab: nextDoc,
      });
      return;
    }

    if (action === "toggle-locale") {
      playUiTap();
      const actionContext = options.getActionContext();
      actionContext.state.locale = actionContext.state.locale === "en" ? "zh" : "en";
      actionContext.persistProgress();
      options.render();
      return;
    }

    if (action === "player-notification-open") {
      playUiTap();
      const rawIx = target.dataset.notificationIndex;
      const ix = rawIx === undefined ? NaN : Number.parseInt(rawIx, 10);
      const list = options.state.pendingPlayerNotifications;
      if (!Number.isFinite(ix) || ix < 0 || ix >= list.length) {
        return;
      }

      const item = list[ix];
      if (!item) {
        return;
      }

      const actionContext = options.getActionContext();
      actionContext.state.pendingPlayerNotifications = list.filter((_, j) => j !== ix);

      if (options.state.activeTab === "gatcha") {
        cancelSlotTimers();
      }
      actionContext.persistProgress();
      if (item.action === "market") {
        void openMarket(actionContext);
        return;
      }
      if (item.action === "off-books") {
        void openOffBooks(actionContext);
        return;
      }
      if (item.action === "blackjack") {
        void startBlackjack(actionContext);
        return;
      }
      if (item.action === "intro") {
        resetToIntro(actionContext);
        return;
      }
      options.navigateToRoute(getPlayRoute("spill-job"));
      return;
    }

    if (action === "switch-tab") {
      if (options.state.activeTab === "gatcha") {
        cancelSlotTimers();
      }

      const nextTab = target.dataset.tab;
      if (isAppTab(nextTab)) {
        options.state.daySleepHudOpen = false;
        if ((nextTab === "story" || nextTab === "profile") && blockIfAuthNotReady(options)) {
          return;
        }
        playUiTab();
        if (nextTab === "privacy-policy") {
          const nextDoc = target.dataset.legalDocumentTab;
          options.navigateToRoute({
            tab: "privacy-policy",
            legalDocumentTab: isLegalDocumentTab(nextDoc) ? nextDoc : "privacy-policy",
          });
          return;
        }

        options.navigateToRoute(nextTab === "play" ? getPlayRouteFromState(options.state.play) : { tab: nextTab });
      }
      return;
    }

    if (action === "go-intro") {
      playUiTap();
      if (options.state.activeTab === "gatcha") {
        cancelSlotTimers();
      }
      resetToIntro(options.getActionContext());
      return;
    }

    if (action === "open-market" || action === "go-market") {
      playUiTap();
      if (options.state.activeTab === "gatcha") {
        cancelSlotTimers();
      }
      void openMarket(options.getActionContext());
      return;
    }

    if (action === "buy-deal" || action === "black-market-take") {
      playUiTap();
      const dealId = target.dataset.dealId ?? "";
      if (!isMarketDealId(dealId)) {
        return;
      }
      void purchaseMarketDeal(options.getActionContext(), dealId);
      return;
    }

    if (action === "leave-market" || action === "black-market-decline" || action === "black-market-bar") {
      playUiTap();
      if (options.state.activeTab === "gatcha") {
        cancelSlotTimers();
      }
      options.navigateToRoute(getPlayRoute("intro"));
      return;
    }

    if (action === "spill-job-play-again") {
      playUiTap();
      restartSpillJobSession(options.getActionContext());
      return;
    }

    if (action === "spill-job-select-intensity") {
      const intensity = target.dataset.intensity;
      if (isScamIntensity(intensity)) {
        playUiTap();
        selectSpillJobIntensity(options.getActionContext(), intensity);
      }
      return;
    }

    if (action === "spill-job-begin-shuffle") {
      playUiPrimary();
      beginSpillJobShuffle(options.getActionContext());
      return;
    }

    if (action === "spill-job-arm-skill") {
      const skillId = target.dataset.skillId;
      if (isSkillId(skillId)) {
        playUiTick();
        armSpillJobSkill(options.getActionContext(), skillId);
      }
      return;
    }

    if (action === "spill-job-commit-guess") {
      playUiPrimary();
      commitSpillJobNpcGuess(options.getActionContext());
      return;
    }

    if (action === "spill-job-next-round") {
      playUiWin();
      nextSpillJobRound(options.getActionContext());
      return;
    }

    if (action === "spill-job-walk-away") {
      playUiTap();
      walkAwayFromSpillJob(options.getActionContext());
      return;
    }

    if (action === "spill-job-retry-settlement") {
      playUiPrimary();
      void retrySpillJobSettlement(options.getActionContext());
      return;
    }

    if (action === "spill-job-back-bar") {
      playUiTap();
      if (options.state.activeTab === "gatcha") {
        cancelSlotTimers();
      }
      options.navigateToRoute(getPlayRoute("intro"));
      return;
    }

    if (action === "start-gatcha") {
      playUiPrimary();
      if (
        !playLandingEntryTransition("gatcha", () => {
          options.navigateToRoute({ tab: "gatcha" });
        })
      ) {
        return;
      }
      return;
    }

    if (options.state.activeTab === "gatcha") {
      if (options.state.live.authStatus !== "ready") {
        if (action === "slot-leave") {
          playUiTap();
          cancelSlotTimers();
          options.navigateToRoute(getPlayRoute("intro"));
        }
        return;
      }

      if (action === "slot-bet-inc") {
        const steps = Number(target.dataset.betSteps ?? "1");
        playUiTick();
        bumpBet(options.state.gatchaSlot, Number.isFinite(steps) ? steps : 1);
        options.render();
        return;
      }

      if (action === "slot-bet-dec") {
        const steps = Number(target.dataset.betSteps ?? "1");
        playUiTick();
        bumpBet(options.state.gatchaSlot, -(Number.isFinite(steps) ? steps : 1));
        options.render();
        return;
      }

      if (action === "slot-bet-max") {
        playUiTap();
        applyMaxBet(options.state.gatchaSlot);
        options.render();
        return;
      }

      if (action === "slot-continue") {
        playUiTap();
        void settleCurrentSpin({
          context: options.getActionContext(),
          state: options.state,
          slot: options.state.gatchaSlot,
          render: options.render,
        });
        return;
      }

      if (action === "slot-leave") {
        playUiTap();
        cancelSlotTimers();
        options.navigateToRoute(getPlayRoute("intro"));
        return;
      }
    }

    const actionContext = options.getActionContext();

    switch (action) {
      case "start-run":
        playUiPrimary();
        if (!playLandingEntryTransition("scratch", () => {
          void startRun(actionContext);
        })) {
          return;
        }
        return;
      case "start-blackjack": {
        playUiPrimary();
        if (
          !playLandingEntryTransition("blackjack", () => {
            void startBlackjack(actionContext);
          })
        ) {
          return;
        }
        return;
      }
      case "start-spill-job": {
        playUiPrimary();
        if (!playLandingEntryTransition("spill-job", () => {
          options.navigateToRoute({ tab: "play", stage: "spill-job" });
        })) {
          return;
        }
        return;
      }
      case "start-off-books": {
        playUiPrimary();
        if (!playLandingEntryTransition("off-books", () => {
          void openOffBooks(actionContext);
        })) {
          return;
        }
        return;
      }
      case "off-books-accept": {
        playUiTap();
        void runSelectedGig(actionContext);
        return;
      }
      case "off-books-pick-gig": {
        const gigId = target.getAttribute("data-gig-id");
        if (!gigId) {
          return;
        }
        playUiTap();
        pickGig(actionContext, gigId);
        return;
      }
      case "off-books-choose-tool": {
        const rawToolId = target.getAttribute("data-tool-id");
        const toolId = rawToolId === "fixer" || rawToolId === "lookout" || rawToolId === "plates" ? rawToolId : null;
        playUiTick();
        chooseTool(actionContext, toolId);
        return;
      }
      case "off-books-run": {
        playUiPrimary();
        void runSelectedGig(actionContext);
        return;
      }
      case "off-books-back-board": {
        playUiTap();
        backToBoard(actionContext);
        return;
      }
      case "off-books-another": {
        playUiTap();
        void prepareNextOffBooksJob(actionContext);
        return;
      }
      case "off-books-done": {
        playUiTap();
        offBooksExitHome(actionContext);
        return;
      }
      case "continue-ticket":
        playUiTap();
        void continueTicket(actionContext);
        return;
      case "cash-out":
        playUiTap();
        void cashOut(actionContext);
        return;
      case "face-blackjack":
        playUiPrimary();
        void faceRex(actionContext);
        return;
      case "blackjack-stand":
        playUiTap();
        void blackjackStand(actionContext);
        return;
      case "blackjack-hit":
        playUiTap();
        void blackjackHit(actionContext);
        return;
      case "blackjack-double":
        playUiTap();
        void blackjackDouble(actionContext);
        return;
      case "blackjack-deal":
        playUiPrimary();
        void blackjackDeal(actionContext);
        return;
      case "blackjack-next":
        playUiTap();
        void blackjackNextRound(actionContext);
        return;
      case "blackjack-max-bet":
        playUiTick();
        maxBlackjackBet(actionContext);
        return;
      case "blackjack-add-bet":
      case "blackjack-sub-bet": {
        playUiTick();
        const parsed = Number(target.dataset.delta ?? "0");
        const delta = Number.isFinite(parsed) ? parsed : 0;
        adjustBlackjackBet(actionContext, delta * (action === "blackjack-sub-bet" ? -1 : 1));
        return;
      }
      case "blackjack-walk-away":
        playUiTap();
        void walkAwayFromBlackjack(actionContext);
        return;
      case "bj-select-table": {
        playUiTap();
        const tableId = parseBlackjackTableId(target.dataset.table);
        if (!tableId) {
          return;
        }
        blackjackSelectTable(actionContext, tableId);
        return;
      }
      case "bj-cancel-seat":
        playUiTap();
        blackjackCancelEntry(actionContext);
        return;
      case "bj-confirm-seat":
        playUiPrimary();
        void blackjackConfirmSeat(actionContext);
        return;
      case "bj-buyin-max":
        playUiTap();
        blackjackMaxPendingBuy(actionContext);
        return;
      case "bj-buyin-delta": {
        playUiTick();
        const parsed = Number(target.dataset.delta ?? "0");
        const delta = Number.isFinite(parsed) ? parsed : 0;
        blackjackAdjustPendingBuy(actionContext, delta);
        return;
      }
      case "bj-exit-venue":
        playUiTap();
        void blackjackExitVenueHome(actionContext);
        return;
      case "bj-moons-risk":
        playUiPrimary();
        void blackjackMoonsRisk(actionContext);
        return;
      case "select-scratch-sku": {
        playUiTick();
        const raw = target.dataset.sku;
        const sku: ScratchLotterySku | null =
          raw === "cheap" || raw === "normal" || raw === "risky" ? raw : null;
        if (!sku) {
          return;
      }
        selectScratchSku(actionContext, sku);
        return;
      }
      case "buy-scratch-card":
        playUiPrimary();
        if (blockIfBackendSessionMissing(options)) {
          return;
        }
        void buyScratchCard(actionContext);
        return;
      case "settle-scratch-reward":
        playUiWin();
        void settleScratchLotteryReward(actionContext);
        return;
      case "play-again":
        playUiTap();
        void playAgain(actionContext);
        return;
      case "boss-loan": {
        playUiTap();
        const rawAmt = target.dataset.loanAmount ?? "100";
        const parsedAmt = Number(rawAmt);
        const amount = Number.isFinite(parsedAmt) ? Math.max(1, Math.floor(parsedAmt)) : 100;
        void takeBossLoan(options.getActionContext(), amount);
        return;
      }
      default:
        return;
    }
  });

  bindGatchaArmDrag(options);
}
