import { gsap } from "gsap";

import type { AppState, CupId, SkillId, SpillJobSessionState } from "../app-types";
import {
  buildShuffleTimeline,
  playLastPourCinematic,
  playReveal,
  playSkillCue,
  resetCupStage,
  setNpcMood,
  type CupStageElements,
} from "../spill-job-cups/animator";

let currentShuffle: gsap.core.Timeline | null = null;
let currentShuffleStartedAt: number | null = null;
let lastSkillCueFiredAt: number | null = null;
let currentCinematic: gsap.core.Timeline | null = null;
let revealedForRound: number | null = null;
let cinematicTokenAtFire: CupId | null = null;

function killCurrentShuffle(): void {
  currentShuffle?.kill();
  currentShuffle = null;
  currentShuffleStartedAt = null;
}

function resetState(): void {
  killCurrentShuffle();
  currentCinematic?.kill();
  currentCinematic = null;
  lastSkillCueFiredAt = null;
  revealedForRound = null;
  cinematicTokenAtFire = null;
}

function readStageElements(appRoot: HTMLElement): CupStageElements | null {
  const stage = appRoot.querySelector<HTMLElement>("[data-shuffle-stage]");
  if (!stage) {
    return null;
  }

  const cups = Array.from(stage.querySelectorAll<HTMLElement>(".cup-stage__cup"));
  const tokens = Array.from(stage.querySelectorAll<HTMLElement>(".cup-stage__token"));
  const vfx = stage.querySelector<HTMLElement>("[data-cup-vfx]");
  const overlay = stage.querySelector<HTMLElement>("[data-cinematic-overlay]");
  const bottle = stage.querySelector<HTMLElement>("[data-cinematic-bottle]");
  const trailContainer = stage.querySelector<SVGSVGElement>("[data-cinematic-trail]");
  const trail = trailContainer?.querySelector<SVGPathElement>("path");
  if (cups.length !== 3 || tokens.length !== 3 || !vfx || !overlay || !bottle || !trailContainer || !trail) {
    return null;
  }

  return { cups, tokens, vfx, overlay, bottle, trail, trailContainer };
}

function startShuffle(state: SpillJobSessionState, elements: CupStageElements): void {
  if (!state.shuffleTimeline) {
    return;
  }

  killCurrentShuffle();
  resetCupStage(elements.cups);
  currentShuffle = buildShuffleTimeline(
    state.shuffleTimeline.swapScript,
    state.shuffleTimeline.peekSlot,
    elements.cups,
    elements.tokens,
  );
  currentShuffleStartedAt = state.shuffleTimeline.startedAt;
  const elapsed = (Date.now() - state.shuffleTimeline.startedAt) / 1000;
  if (elapsed > 0) {
    currentShuffle.seek(elapsed, false);
  }
  currentShuffle.play();
}

function maybePlaySkillCue(appRoot: HTMLElement, state: SpillJobSessionState, elements: CupStageElements): void {
  const cue = state.lastSkillCue;
  if (!cue || cue.firedAt === lastSkillCueFiredAt) {
    return;
  }
  if (Date.now() - cue.firedAt > 1500) {
    lastSkillCueFiredAt = cue.firedAt;
    return;
  }
  lastSkillCueFiredAt = cue.firedAt;

  if (cue.skillId === "last-pour") {
    const fromSlot = cinematicTokenAtFire ?? state.tokenCupId;
    const npcElement = appRoot.querySelector<HTMLElement>("[data-npc-stage]");
    currentCinematic?.kill();
    currentShuffle?.pause();
    currentCinematic = playLastPourCinematic({
      els: elements,
      fromSlot,
      toSlot: state.tokenCupId,
      npcEl: npcElement ?? null,
      onComplete: () => {
        currentShuffle?.resume();
        currentCinematic = null;
      },
    });
  } else {
    playSkillCue(cue.skillId as SkillId, elements.cups, elements.tokens, elements.vfx, state.tokenCupId);
  }
}

function maybePlayReveal(state: SpillJobSessionState, elements: CupStageElements): void {
  if (state.phase !== "result-win" && state.phase !== "result-caught") {
    revealedForRound = null;
    return;
  }
  if (revealedForRound === state.roundIndex) {
    return;
  }
  revealedForRound = state.roundIndex;
  playReveal({
    tokenSlot: state.tokenCupId,
    win: state.phase === "result-win",
    cups: elements.cups,
    tokens: elements.tokens,
  });
}

function syncNpc(appRoot: HTMLElement, state: SpillJobSessionState): void {
  const npcElement = appRoot.querySelector<HTMLElement>("[data-npc-stage]");
  if (!npcElement) {
    return;
  }
  setNpcMood(npcElement, state.npcMood, state.npc.species);
}

export function syncSpillJobCupAnimations(appRoot: HTMLElement, state: AppState): void {
  const session =
    state.activeTab === "play" && state.play.stage === "spill-job" ? state.play.spillJob : null;

  if (!session) {
    resetState();
    return;
  }

  syncNpc(appRoot, session);

  if (session.phase !== "shuffle" && session.phase !== "guess") {
    if (session.phase !== "result-win" && session.phase !== "result-caught") {
      killCurrentShuffle();
      currentCinematic?.kill();
      currentCinematic = null;
    }
  }

  const elements = readStageElements(appRoot);
  if (!elements) {
    return;
  }

  if (session.phase === "shuffle") {
    if (!session.shuffleTimeline) {
      return;
    }
    if (currentShuffleStartedAt !== session.shuffleTimeline.startedAt) {
      cinematicTokenAtFire = session.tokenCupId;
      startShuffle(session, elements);
    }
    maybePlaySkillCue(appRoot, session, elements);
    cinematicTokenAtFire = session.tokenCupId;
  } else if (session.phase === "guess") {
    currentShuffle?.pause();
  } else if (session.phase === "result-win" || session.phase === "result-caught") {
    maybePlayReveal(session, elements);
  }
}

export function destroySpillJobCupAnimations(): void {
  resetState();
}
