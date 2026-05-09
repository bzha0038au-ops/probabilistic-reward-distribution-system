import type { BlackjackSfxKind } from "../app-types";
import { ensureUiAudio, isUiSoundMuted } from "./ui-sounds";

function withAudioContext(fn: (ctx: AudioContext, now: number) => void): void {
  if (isUiSoundMuted()) {
    return;
  }
  const ctx = ensureUiAudio();
  if (!ctx) {
    return;
  }

  fn(ctx, ctx.currentTime);
}

function scheduleBeep(
  ctx: AudioContext,
  startAt: number,
  freq: number,
  durationSec: number,
  opts?: { type?: OscillatorType; gain?: number; freqEnd?: number },
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts?.type ?? "sine";
  osc.frequency.setValueAtTime(freq, startAt);
  const endFreq = opts?.freqEnd ?? freq;
  if (Math.abs(endFreq - freq) > 0.5) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), startAt + durationSec);
  }

  const peak = opts?.gain ?? 0.085;
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + durationSec + 0.025);
}

/** Chips sliding into the rail when seating. */
export function playBlackjackSeatSfx(): void {
  withAudioContext((ctx, now) => {
    scheduleBeep(ctx, now, 220, 0.06, { type: "triangle", gain: 0.055 });
    scheduleBeep(ctx, now + 0.07, 330, 0.07, { type: "triangle", gain: 0.06 });
    scheduleBeep(ctx, now + 0.15, 440, 0.09, { type: "sine", gain: 0.05 });
  });
}

/** Four quick taps — initial deal when play continues. */
export function playBlackjackDealSfx(): void {
  withAudioContext((ctx, now) => {
    const notes = [392, 494, 587, 698];
    notes.forEach((hz, i) => {
      scheduleBeep(ctx, now + i * 0.052, hz, 0.048, { type: "triangle", gain: 0.052 });
    });
  });
}

export function playBlackjackHitSfx(): void {
  withAudioContext((ctx, now) => {
    scheduleBeep(ctx, now, 660, 0.055, { type: "triangle", gain: 0.062, freqEnd: 520 });
  });
}

export function playBlackjackStandSfx(): void {
  withAudioContext((ctx, now) => {
    scheduleBeep(ctx, now, 330, 0.09, { type: "sine", gain: 0.065, freqEnd: 245 });
  });
}

export function playBlackjackDoubleSfx(): void {
  withAudioContext((ctx, now) => {
    scheduleBeep(ctx, now, 180, 0.05, { type: "square", gain: 0.035 });
    scheduleBeep(ctx, now + 0.045, 520, 0.07, { type: "triangle", gain: 0.07, freqEnd: 740 });
  });
}

function playWinArpeggio(): void {
  withAudioContext((ctx, now) => {
    const chord = [523, 659, 784, 988];
    chord.forEach((hz, i) => {
      scheduleBeep(ctx, now + i * 0.045, hz, 0.11, { type: "sine", gain: 0.055 });
    });
  });
}

function playLoseThunk(): void {
  withAudioContext((ctx, now) => {
    scheduleBeep(ctx, now, 145, 0.14, { type: "triangle", gain: 0.075, freqEnd: 90 });
    scheduleBeep(ctx, now + 0.08, 98, 0.18, { type: "sawtooth", gain: 0.04 });
  });
}

function playPushTone(): void {
  withAudioContext((ctx, now) => {
    scheduleBeep(ctx, now, 392, 0.1, { type: "sine", gain: 0.055 });
    scheduleBeep(ctx, now + 0.11, 392, 0.1, { type: "sine", gain: 0.055 });
  });
}

function playBustBuzz(): void {
  withAudioContext((ctx, now) => {
    scheduleBeep(ctx, now, 185, 0.09, { type: "sawtooth", gain: 0.045, freqEnd: 110 });
    scheduleBeep(ctx, now + 0.06, 140, 0.14, { type: "square", gain: 0.038 });
  });
}

function playNaturalSparkle(): void {
  withAudioContext((ctx, now) => {
    const sparkle = [784, 988, 1175, 1319];
    sparkle.forEach((hz, i) => {
      scheduleBeep(ctx, now + i * 0.038, hz, 0.09, { type: "sine", gain: 0.045 });
    });
  });
}

export function playBlackjackOutcomeFromSfx(kind: BlackjackSfxKind): void {
  switch (kind) {
    case "player_natural":
      playNaturalSparkle();
      return;
    case "push_double_natural":
      playPushTone();
      return;
    case "dealer_natural":
      playLoseThunk();
      return;
    case "dealer_bust":
    case "player_win":
      playWinArpeggio();
      return;
    case "house_win":
      playLoseThunk();
      return;
    case "push":
      playPushTone();
      return;
    case "player_bust":
    case "double_bust":
      playBustBuzz();
  }
}

/** @deprecated Prefer `playBlackjackOutcomeFromSfx` — line text may be localized. */
export function playBlackjackOutcomeFromLine(line: string): void {
  const u = line.toUpperCase();

  if (u.includes("NATURAL")) {
    playNaturalSparkle();
    return;
  }
  if (u.includes("DOUBLE BLACKJACK")) {
    playPushTone();
    return;
  }
  if (u.includes("DEALER BLACKJACK")) {
    playLoseThunk();
    return;
  }
  if (u.includes("DEALER BUSTS")) {
    playWinArpeggio();
    return;
  }
  if (u.includes("YOU WIN")) {
    playWinArpeggio();
    return;
  }
  if (u.includes("HOUSE WINS")) {
    playLoseThunk();
    return;
  }
  if (u.includes("PUSH")) {
    playPushTone();
    return;
  }
  if (u.includes("BUST")) {
    playBustBuzz();
  }
}

export function playBlackjackMoonWinSfx(): void {
  withAudioContext((ctx, now) => {
    scheduleBeep(ctx, now, 523, 0.07, { type: "sine", gain: 0.06 });
    scheduleBeep(ctx, now + 0.07, 784, 0.12, { type: "sine", gain: 0.065, freqEnd: 988 });
  });
}

export function playBlackjackMoonLoseSfx(): void {
  withAudioContext((ctx, now) => {
    scheduleBeep(ctx, now, 420, 0.08, { type: "triangle", gain: 0.055, freqEnd: 220 });
    scheduleBeep(ctx, now + 0.09, 165, 0.15, { type: "sawtooth", gain: 0.042 });
  });
}

export function playBlackjackNextHandSfx(): void {
  withAudioContext((ctx, now) => {
    scheduleBeep(ctx, now, 349, 0.055, { type: "triangle", gain: 0.048 });
    scheduleBeep(ctx, now + 0.06, 440, 0.065, { type: "sine", gain: 0.05 });
  });
}
