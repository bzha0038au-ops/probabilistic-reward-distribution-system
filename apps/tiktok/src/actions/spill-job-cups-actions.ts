import type { PlayActionContext } from "./play-actions";
import type { ScamIntensity, SkillId, SpillJobSessionState } from "../app-types";
import {
  getSpillJobCopy,
} from "../spill-job-cups/copy";
import { applySkill, clampHeat, resolveGuess, shouldBustOut } from "../spill-job-cups/cup-engine";
import { createSpillJobBetState, attachSpillJobShuffle } from "../spill-job-cups/session";
import { caughtNpcMoodFor } from "../spill-job-cups/npc-roster";
import { SKILLS } from "../spill-job-cups/scam-skills";
import { formatMoney } from "../game-utils";

function sample(lines: string[], seed: number): string {
  return lines[Math.abs(seed) % lines.length] ?? "";
}

function sessionFor(context: PlayActionContext): SpillJobSessionState | null {
  if (context.state.play.stage !== "spill-job") {
    return null;
  }
  return context.state.play.spillJob;
}

function persistAndRender(context: PlayActionContext): void {
  context.persistProgress();
  context.render();
}

export function restartSpillJobSession(context: PlayActionContext): void {
  if (context.state.play.stage !== "spill-job") {
    return;
  }

  context.state.play.spillJob = createSpillJobBetState();
  persistAndRender(context);
}

export function selectSpillJobIntensity(context: PlayActionContext, intensity: ScamIntensity): void {
  const session = sessionFor(context);
  if (!session || session.phase !== "bet") {
    return;
  }

  context.state.play.spillJob = createSpillJobBetState({
    intensity,
    carry: {
      nightCash: session.nightCash,
      heat: session.heat,
      roundIndex: session.roundIndex - 1,
      consecutiveCaught: session.consecutiveCaught,
    },
  });
  context.recordBeat(`Yoyo settles on a ${intensity} shuffle. Bet ${formatMoney(context.state.play.spillJob.bet)}.`);
  persistAndRender(context);
}

export function beginSpillJobShuffle(context: PlayActionContext, now = Date.now()): void {
  const session = sessionFor(context);
  if (!session || session.phase !== "bet") {
    return;
  }

  context.state.play.spillJob = attachSpillJobShuffle(session, now);
  context.recordBeat("Cups blur across the counter.");
  persistAndRender(context);
}

export function armSpillJobSkill(context: PlayActionContext, skillId: SkillId, now = Date.now()): void {
  const session = sessionFor(context);
  if (!session || session.phase !== "shuffle") {
    return;
  }

  const result = applySkill(session, skillId, now);
  if (!result.ok) {
    context.recordBeat(`Yoyo reaches for ${SKILLS[skillId].label} but the moment is gone (${result.reason ?? "blocked"}).`);
    return;
  }

  context.state.play.spillJob = {
    ...session,
    tokenCupId: result.tokenCupId,
    heat: clampHeat(session.heat + result.heatDelta),
    skillsUsed: [...session.skillsUsed, skillId],
    skillsArmed: [...session.skillsArmed, skillId],
    lastSkillCue: { skillId, firedAt: now },
    cinematicLockUntil: skillId === "last-pour" ? now + 1400 : session.cinematicLockUntil,
  };
  context.recordBeat(`${SKILLS[skillId].label} lands. Heat +${result.heatDelta}.`);
  persistAndRender(context);
}

export function commitSpillJobNpcGuess(context: PlayActionContext): void {
  const session = sessionFor(context);
  if (!session || (session.phase !== "shuffle" && session.phase !== "guess")) {
    return;
  }
  const copy = getSpillJobCopy(context.state.locale);

  const guessing = session.phase === "shuffle" ? { ...session, phase: "guess" as const } : session;
  const resolution = resolveGuess(guessing);
  const revealedCups = guessing.cups.map((cup) => ({ ...cup, revealed: true }));
  const nextHeat = clampHeat(guessing.heat + resolution.heatDelta);
  const nextCash = guessing.nightCash + resolution.payout;

  if (resolution.win) {
    const next: SpillJobSessionState = {
      ...guessing,
      phase: "result-win",
      cups: revealedCups,
      npcGuessId: resolution.npcGuessId,
      nightCash: nextCash,
      heat: nextHeat,
      consecutiveCaught: 0,
      lastPayout: resolution.payout,
      lastResultCopy: `${sample(copy.winLines, guessing.roundIndex + guessing.heat)} ${copy.result.winBody}`,
      npcMood: "defeated",
    };
    context.state.play.spillJob = next;
    context.recordBeat(`Round ${next.roundIndex} pays ${formatMoney(resolution.payout)}. Pot now ${formatMoney(next.nightCash)}.`);
    persistAndRender(context);
    return;
  }

  const consecutive = resolution.consecutiveCaughtNext;
  const bust = shouldBustOut(nextHeat, consecutive);
  if (bust) {
    context.state.play.spillJob = {
      ...guessing,
      phase: "bust-out",
      cups: revealedCups,
      npcGuessId: resolution.npcGuessId,
      nightCash: 0,
      heat: 0,
      consecutiveCaught: 0,
      lastPayout: resolution.payout,
      lastResultCopy: copy.result.bustBody,
      npcMood: "enraged",
    };
    context.recordBeat("Heat boils over. Owner kicks Yoyo into the alley.");
    persistAndRender(context);
    return;
  }

  context.state.play.spillJob = {
    ...guessing,
    phase: "result-caught",
    cups: revealedCups,
    npcGuessId: resolution.npcGuessId,
    nightCash: Math.max(0, nextCash),
    heat: nextHeat,
    consecutiveCaught: consecutive,
    lastPayout: resolution.payout,
    lastResultCopy: `${sample(copy.caughtLines, guessing.roundIndex + guessing.heat)} ${copy.result.caughtBody}`,
    npcMood: caughtNpcMoodFor(guessing.npc.species),
  };
  context.recordBeat(
    `Caught. Heat at ${context.state.play.spillJob.heat}. Pot ${formatMoney(context.state.play.spillJob.nightCash)}.`,
  );
  persistAndRender(context);
}

export function nextSpillJobRound(context: PlayActionContext): void {
  const session = sessionFor(context);
  if (!session || (session.phase !== "result-win" && session.phase !== "result-caught")) {
    return;
  }

  context.state.play.spillJob = createSpillJobBetState({
    intensity: session.intensity,
    carry: {
      nightCash: session.nightCash,
      heat: session.heat,
      roundIndex: session.roundIndex,
      consecutiveCaught: session.consecutiveCaught,
    },
  });
  context.recordBeat(`Round ${context.state.play.spillJob.roundIndex} cued.`);
  persistAndRender(context);
}

export function walkAwayFromSpillJob(context: PlayActionContext): void {
  const session = sessionFor(context);
  if (!session || session.phase === "bust-out" || session.phase === "walk-away") {
    return;
  }
  const copy = getSpillJobCopy(context.state.locale);

  context.state.play.spillJob = {
    ...session,
    phase: "walk-away",
    cups: session.cups.map((cup) => ({ ...cup, revealed: true })),
    lastResultCopy: copy.result.walkBody,
  };
  context.recordBeat(`Yoyo walks with ${formatMoney(session.nightCash)} and shuts the cup case.`);
  persistAndRender(context);
}
