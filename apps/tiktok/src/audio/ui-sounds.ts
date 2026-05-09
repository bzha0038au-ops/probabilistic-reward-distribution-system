/**
 * Short procedural UI sounds via Web Audio (works without Phaser).
 * Browsers may start AudioContext suspended until a user gesture — call ensureUiAudio from click handlers first.
 */

let context: AudioContext | null = null;

/** Module-level mute; kept in sync with `AppState.uiSoundMuted` on each render + toggle. */
let uiMuted = false;

export function setUiSoundMuted(muted: boolean): void {
  uiMuted = muted;
}

export function isUiSoundMuted(): boolean {
  return uiMuted;
}

function getAudioContextClass(): typeof AudioContext | null {
  if (typeof globalThis === "undefined") {
    return null;
  }
  const g = globalThis as typeof globalThis & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

export function ensureUiAudio(): AudioContext | null {
  const AC = getAudioContextClass();
  if (!AC) {
    return null;
  }
  if (!context) {
    try {
      context = new AC();
    } catch {
      return null;
    }
  }
  if (context.state === "suspended") {
    void context.resume();
  }
  return context;
}

function playOneShot(
  setup: (ctx: AudioContext, t: number, osc: OscillatorNode, gain: GainNode) => void,
): void {
  if (uiMuted) {
    return;
  }
  const ctx = ensureUiAudio();
  if (!ctx) {
    return;
  }

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, t);
  osc.connect(gain);
  gain.connect(ctx.destination);
  /* `setup` schedules `osc.stop(...)` — must run after `start()`. */
  osc.start(t);
  setup(ctx, t, osc, gain);
}

export function playUiTab(): void {
  playOneShot((_c, t, osc, gain) => {
    osc.type = "sine";
    osc.frequency.setValueAtTime(740, t);
    osc.frequency.exponentialRampToValueAtTime(980, t + 0.028);
    gain.gain.exponentialRampToValueAtTime(0.055, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    osc.stop(t + 0.07);
  });
}

export function playUiTick(): void {
  playOneShot((_c, t, osc, gain) => {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(880, t);
    gain.gain.exponentialRampToValueAtTime(0.035, t + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
    osc.stop(t + 0.04);
  });
}

export function playUiTap(): void {
  playOneShot((_c, t, osc, gain) => {
    osc.type = "sine";
    osc.frequency.setValueAtTime(560, t);
    gain.gain.exponentialRampToValueAtTime(0.05, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);
    osc.stop(t + 0.055);
  });
}

export function playUiPrimary(): void {
  playOneShot((_c, t, osc, gain) => {
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.065, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    osc.stop(t + 0.14);
  });
}

export function playUiSpin(): void {
  playOneShot((_c, t, osc, gain) => {
    osc.type = "sine";
    osc.frequency.setValueAtTime(200, t);
    osc.frequency.exponentialRampToValueAtTime(480, t + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.078, t + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.stop(t + 0.22);
  });
}

export function playUiWin(): void {
  playOneShot((_c, t, osc, gain) => {
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.setValueAtTime(780, t + 0.072);
    gain.gain.exponentialRampToValueAtTime(0.06, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.045, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.stop(t + 0.22);
  });
}

/** Short noise burst for engagement mega-jackpot (H5 path; Phaser also shakes). */
export function playUiEngagementExplosion(): void {
  if (uiMuted) {
    return;
  }
  const ctx = ensureUiAudio();
  if (!ctx) {
    return;
  }
  const t = ctx.currentTime;
  const dur = 0.22;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    const env = 1 - i / data.length;
    data[i] = (Math.random() * 2 - 1) * env * 0.85;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const gain = ctx.createGain();
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(2400, t);
  f.frequency.exponentialRampToValueAtTime(180, t + dur);
  src.connect(f);
  f.connect(gain);
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.11, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.start(t);
  src.stop(t + dur);
}
