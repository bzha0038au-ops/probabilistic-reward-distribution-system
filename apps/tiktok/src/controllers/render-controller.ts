import type { AppState } from "../app-types";
import type { PlayActionContext } from "../actions";
import { setUiSoundMuted } from "../audio/ui-sounds";
import { destroyBlackjackTablePhaser, syncBlackjackTablePhaser } from "../phaser/blackjack-table-phaser";
import {
  destroyGatchaReelsPhaser,
  notifyGatchaReelsState,
  syncGatchaReelsPhaser,
} from "../phaser/gatcha-reels-phaser";
import { destroyLandingEntryPhaser } from "../phaser/landing-entry-transition";
import { destroyDaySleepPhaser } from "../phaser/day-sleep-transition";
import { destroyMinisPhaser, syncMinisPhaserAmbience } from "../phaser/minis-phaser-ambience";
import { patchGatchaViewDom } from "../views/gatcha-dom-patch";
import { hydrateScratchController } from "./scratch-controller";
import { syncBlackjackTableAnimations } from "./blackjack-anim-controller";
import { destroySpillJobCupAnimations, syncSpillJobCupAnimations } from "./spill-job-cups-anim-controller";
import { syncTestingHooks } from "./testing-controller";
import { renderApp } from "../views";

function computeShellKey(state: AppState): string {
  const locSeg = `~${state.locale}`;
  const dayHudSeg = state.daySleepHudOpen ? "~dh1" : "~dh0";
  const wakeSeg = `~w${state.pendingPlayerNotifications.length}`;
  if (state.activeTab === "gatcha") {
    return `gatcha:${state.live.authStatus}${locSeg}${dayHudSeg}${wakeSeg}`;
  }
  if (state.activeTab !== "play") {
    return `${state.activeTab}${locSeg}${wakeSeg}`;
  }

  const p = state.play;
  if (p.stage !== "blackjack") {
    return `play:${p.stage}${locSeg}${wakeSeg}`;
  }

  return `play:blackjack:${p.blackjackVenuePhase}${locSeg}${wakeSeg}`;
}

interface RenderControllerOptions {
  appRoot: HTMLDivElement;
  state: AppState;
  getActionContext: () => PlayActionContext;
  getCurrentRouteHash: () => string;
}

export interface RenderController {
  render: () => void;
}

interface ViewportScrollSnapshot {
  landingTop: number | null;
  screenTop: number | null;
}

function captureViewportScroll(appRoot: HTMLElement): ViewportScrollSnapshot {
  const screen = appRoot.querySelector<HTMLElement>(".screen");
  const landing = appRoot.querySelector<HTMLElement>(".landing-home");
  return {
    screenTop: screen ? screen.scrollTop : null,
    landingTop: landing ? landing.scrollTop : null,
  };
}

function restoreViewportScroll(appRoot: HTMLElement, snapshot: ViewportScrollSnapshot): void {
  const screen = appRoot.querySelector<HTMLElement>(".screen");
  const landing = appRoot.querySelector<HTMLElement>(".landing-home");

  if (screen && snapshot.screenTop !== null) {
    screen.scrollTop = snapshot.screenTop;
  }

  if (landing && snapshot.landingTop !== null) {
    landing.scrollTop = snapshot.landingTop;
  }
}

export function createRenderController(options: RenderControllerOptions): RenderController {
  let lastShellKeyForPartialRender: string | null = null;

  const render = (): void => {
    setUiSoundMuted(options.state.uiSoundMuted);
    const shellKey = computeShellKey(options.state);
    const viewportScroll = captureViewportScroll(options.appRoot);

    const gatchaPatchKey = `gatcha:${options.state.live.authStatus}~${options.state.locale}~dh0~w0`;
    const canPatchGatcha =
      shellKey === gatchaPatchKey &&
      lastShellKeyForPartialRender === gatchaPatchKey &&
      options.appRoot.querySelector('[data-view-root="gatcha"]') !== null;

    if (canPatchGatcha) {
      patchGatchaViewDom(options.appRoot, options.state);
      notifyGatchaReelsState(options.state.gatchaSlot);
      destroyLandingEntryPhaser();
      destroyDaySleepPhaser();
      syncTestingHooks({
        state: options.state,
        getCurrentRouteHash: options.getCurrentRouteHash,
        render,
      });
      return;
    }

    destroyGatchaReelsPhaser();
    destroyMinisPhaser();
    destroyBlackjackTablePhaser();
    destroySpillJobCupAnimations();
    destroyDaySleepPhaser();
    options.appRoot.innerHTML = renderApp({
      state: options.state,
    });
    document.documentElement.lang = options.state.locale === "zh" ? "zh-Hans" : "en";
    destroyLandingEntryPhaser();
    lastShellKeyForPartialRender = shellKey;
    syncTestingHooks({
      state: options.state,
      getCurrentRouteHash: options.getCurrentRouteHash,
      render,
    });
    window.requestAnimationFrame(() => {
      restoreViewportScroll(options.appRoot, viewportScroll);
      hydrateScratchController({
        appRoot: options.appRoot,
        getActionContext: options.getActionContext,
      });
      syncMinisPhaserAmbience(options.appRoot, options.state);
      syncGatchaReelsPhaser(options.appRoot, options.state);
      syncBlackjackTablePhaser(options.appRoot, options.state);
      syncSpillJobCupAnimations(options.appRoot, options.state);
      syncBlackjackTableAnimations(options.appRoot, options.state);
    });
  };

  return { render };
}
