import Phaser from "phaser";
import type { AppState, SlotMachineState, SlotSymbolId } from "../app-types";
import { isUiSoundMuted, playUiEngagementExplosion } from "../audio/ui-sounds";
import { SLOT_SYMBOL_ORDER } from "../slot-machine/logic";
import { PHASER_MIN_DRAW_SIZE, clampPhaserBootSize } from "./phaser-boot-helpers";
import roll1Url from "../assets/roll-1.png";
import roll2Url from "../assets/roll-2.png";
import roll3Url from "../assets/roll-3.png";
import roll4Url from "../assets/roll-4.png";
import roll5Url from "../assets/roll-5.png";
import roll6Url from "../assets/roll-6.png";
import roll7Url from "../assets/roll-7.png";
import roll8Url from "../assets/roll-8.png";

const REEL_COUNT = 3;

const SLOT_SPRITE_URLS: Readonly<Record<string, string>> = {
  "roll-1": roll1Url,
  "roll-2": roll2Url,
  "roll-3": roll3Url,
  "roll-4": roll4Url,
  "roll-5": roll5Url,
  "roll-6": roll6Url,
  "roll-7": roll7Url,
  "roll-8": roll8Url,
};

const SLOT_SPRITE_KEYS: Readonly<Record<SlotSymbolId, readonly string[]>> = {
  seven: ["roll-1", "roll-2", "roll-3"],
  skull: ["roll-4", "roll-5"],
  star: ["roll-6"],
  coin: ["roll-7"],
  cherry: ["roll-8"],
};

const gatchaReelGames: (Phaser.Game | null)[] = [null, null, null];
const gatchaReelScenes: (GatchaOneReelScene | null)[] = [null, null, null];
const gatchaReelObservers: (ResizeObserver | null)[] = [null, null, null];
const gatchaReelResizeFrames: (number | null)[] = [null, null, null];

let gatchaLatestSnapshot: SlotMachineState | null = null;

let gatchaAudioGestureCleanup: (() => void) | null = null;

let audioWinTrackedSpinId: string | null = null;

function bindGatchaAudioAfterGesture(appRoot: HTMLElement): void {
  gatchaAudioGestureCleanup?.();
  const resumeAll = (): void => {
    for (let j = 0; j < REEL_COUNT; j += 1) {
      const g = gatchaReelGames[j];
      if (!g) {
        continue;
      }
      const sound = g.sound;
      if (!("context" in sound)) {
        continue;
      }
      resumeAudio(sound.context);
    }
  };
  appRoot.addEventListener("pointerdown", resumeAll, { capture: true });
  gatchaAudioGestureCleanup = () => {
    appRoot.removeEventListener("pointerdown", resumeAll, { capture: true });
    gatchaAudioGestureCleanup = null;
  };
}

export function destroyGatchaReelsPhaser(): void {
  gatchaAudioGestureCleanup?.();
  for (let i = 0; i < REEL_COUNT; i += 1) {
    gatchaReelObservers[i]?.disconnect();
    gatchaReelObservers[i] = null;
    const frame = gatchaReelResizeFrames[i];
    if (frame !== null) {
      cancelAnimationFrame(frame);
    }
    gatchaReelResizeFrames[i] = null;
    gatchaReelGames[i]?.destroy(true);
    gatchaReelGames[i] = null;
    gatchaReelScenes[i] = null;
  }
  gatchaLatestSnapshot = null;
  audioWinTrackedSpinId = null;
}

/** Screen shake + coin burst + explosion SFX for cross-game engagement jackpot. */
export function triggerJackpotEngagementPresentation(): void {
  playUiEngagementExplosion();
  for (let i = 0; i < REEL_COUNT; i += 1) {
    const g = gatchaReelGames[i];
    if (!g) {
      continue;
    }
    const scenes = g.scene.getScenes(true);
    const s = scenes[0];
    if (s?.cameras?.main) {
      s.cameras.main.shake(420, 0.014);
    }
  }

  const mid = gatchaReelScenes[1] ?? gatchaReelScenes[0];
  if (mid) {
    const w = mid.scale.width;
    const h = mid.scale.height;
    for (let k = 0; k < 14; k += 1) {
      const x = w * 0.5 + (Math.random() - 0.5) * 48;
      const y = h * 0.5 + (Math.random() - 0.5) * 28;
      const c = mid.add.circle(x, y, 3 + Math.random() * 3, 0xffd700, 0.92);
      c.setDepth(20);
      mid.tweens.add({
        targets: c,
        y: y - 36 - Math.random() * 36,
        alpha: 0,
        duration: 520 + Math.random() * 220,
        ease: "Cubic.easeOut",
        onComplete: () => {
          c.destroy();
        },
      });
    }
  }
}

export function notifyGatchaReelsState(slot: SlotMachineState): void {
  gatchaLatestSnapshot = cloneSlotSnapshot(slot);

  const audioGame = gatchaReelGames[0];

  if (
    audioGame &&
    slot.phase === "result" &&
    slot.spinId !== null &&
    slot.reelsStoppedMask.every(Boolean) &&
    audioWinTrackedSpinId !== slot.spinId
  ) {
    audioWinTrackedSpinId = slot.spinId;
    playWinFanfare(audioGame, slot.lockedTier);
  }

  for (const scene of gatchaReelScenes) {
    scene?.syncFromState(slot);
  }
}

function cloneSlotSnapshot(slot: SlotMachineState): SlotMachineState {
  return {
    ...slot,
    reelsStoppedMask: [...slot.reelsStoppedMask] as [boolean, boolean, boolean],
    displaySymbols: [...slot.displaySymbols] as [
      SlotSymbolId,
      SlotSymbolId,
      SlotSymbolId,
    ],
  };
}

function resumeAudio(ctx: AudioContext | null): void {
  if (ctx?.state === "suspended") {
    void ctx.resume();
  }
}

function playSpinStart(game: Phaser.Game): void {
  if (isUiSoundMuted()) {
    return;
  }
  const sound = game.sound;
  if (!("context" in sound)) {
    return;
  }

  const ctx = sound.context;
  if (!ctx) {
    return;
  }

  resumeAudio(ctx);
  const t = ctx.currentTime;
  const noiseDur = 0.14;
  const noiseBuf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * noiseDur), ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuf;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.0001, t);
  ng.gain.exponentialRampToValueAtTime(0.06, t + 0.02);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + noiseDur);
  noise.connect(ng);
  ng.connect(ctx.destination);
  noise.start(t);
  noise.stop(t + noiseDur);

  const mel = ctx.createOscillator();
  mel.type = "sawtooth";
  mel.frequency.setValueAtTime(120, t);
  mel.frequency.exponentialRampToValueAtTime(45, t + 0.22);
  const mg = ctx.createGain();
  mg.gain.setValueAtTime(0.0001, t);
  mg.gain.exponentialRampToValueAtTime(0.05, t + 0.04);
  mg.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  mel.connect(mg);
  mg.connect(ctx.destination);
  mel.start(t);
  mel.stop(t + 0.3);
}

function playReelStop(game: Phaser.Game, columnIndex: number): void {
  if (isUiSoundMuted()) {
    return;
  }
  const sound = game.sound;
  if (!("context" in sound)) {
    return;
  }

  const ctx = sound.context;
  if (!ctx) {
    return;
  }

  resumeAudio(ctx);
  const t = ctx.currentTime;
  const base = 240 + columnIndex * 55;
  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.setValueAtTime(base, t);
  osc.frequency.exponentialRampToValueAtTime(base * 0.35, t + 0.07);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.045, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.1);
}

function playWinFanfare(game: Phaser.Game, tier: SlotMachineState["lockedTier"]): void {
  if (isUiSoundMuted()) {
    return;
  }
  if (!tier || tier === "lose") {
    return;
  }

  const sound = game.sound;
  if (!("context" in sound)) {
    return;
  }

  const ctx = sound.context;
  if (!ctx) {
    return;
  }

  resumeAudio(ctx);
  const steps =
    tier === "jackpot"
      ? [523.25, 659.26, 783.99, 1046.5]
      : tier === "big"
        ? [392, 493.88, 587.33]
        : [392, 493.88];
  const t0 = ctx.currentTime + 0.04;
  const stepSec = tier === "jackpot" ? 0.08 : 0.1;

  steps.forEach((freq, i) => {
    const ti = t0 + i * stepSec;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ti);
    g.gain.exponentialRampToValueAtTime(tier === "jackpot" ? 0.07 : 0.055, ti + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ti + 0.2);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(ti);
    osc.stop(ti + 0.22);
  });
}

const STRIP_REPEAT = 10;
const RENDER_REPEAT = 2;

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildStripSymbols(seed: number): SlotSymbolId[] {
  const rand = mulberry32(seed);
  const out: SlotSymbolId[] = [];
  for (let r = 0; r < STRIP_REPEAT; r += 1) {
    const row = [...SLOT_SYMBOL_ORDER];
    for (let i = row.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = row[i]!;
      row[i] = row[j]!;
      row[j] = tmp;
    }
    out.push(...row);
  }
  return out;
}

function stripIndexForSymbol(strip: SlotSymbolId[], sym: SlotSymbolId): number {
  const idx = strip.indexOf(sym);
  return idx >= 0 ? idx : Math.floor(strip.length / 2);
}

class GatchaOneReelScene extends Phaser.Scene {
  private columnIndex!: 0 | 1 | 2;

  private slotRef!: SlotMachineState;

  private lastStopped = false;

  private cellH = 64;

  private stripSymbolIds: SlotSymbolId[] = [];

  private reelInner!: Phaser.GameObjects.Container;

  private spinTimer: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super({ key: "GatchaOneReel" });
  }

  init(data: { slot: SlotMachineState; columnIndex: 0 | 1 | 2 }): void {
    this.slotRef = data.slot;
    this.columnIndex = data.columnIndex;
  }

  preload(): void {
    for (const [key, url] of Object.entries(SLOT_SPRITE_URLS)) {
      if (!this.textures.exists(key)) {
        this.load.image(key, url);
      }
    }
  }

  create(): void {
    gatchaReelScenes[this.columnIndex] = this;
    this.lastStopped = this.slotRef.reelsStoppedMask[this.columnIndex];

    const w = this.scale.width;
    const h = this.scale.height;
    this.cellH = Math.max(28, Math.min(64, Math.floor(h / 3)));
    const maskH = this.cellH * 3;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const cycle = this.cellH * SLOT_SYMBOL_ORDER.length * STRIP_REPEAT;

    const outer = this.add.container(cx, cy);
    outer.setDepth(1);

    const maskShape = this.make.graphics({ x: 0, y: 0 }, false);
    maskShape.fillStyle(0xffffff, 1);
    maskShape.fillRect(cx - w * 0.5, cy - maskH * 0.5, w, maskH);
    outer.setMask(maskShape.createGeometryMask());

    const inner = this.add.container(0, 0);
    outer.add(inner);
    this.reelInner = inner;

    const i = this.columnIndex;
    const symbols = buildStripSymbols(Date.now() + i * 9973);
    this.stripSymbolIds = symbols;

    const landed = this.slotRef.reelsStoppedMask[i];
    const sym = landed ? this.slotRef.displaySymbols[i] : symbols[Math.floor(symbols.length / 2)]!;
    const k = stripIndexForSymbol(symbols, sym);

    // Render two physical copies of the strip so the wrap point (inner.y crossing
    // -cycle) and any land target stay inside the rendered span. The strip's
    // logical period is `cycle = symbols.length * cellH`, but a single copy only
    // covers (length - 1) * cellH, leaving a one-cell gap that previously caused
    // the reel to flash blank on wrap and to settle into an unrendered row after
    // landing.
    const targetSize = Math.floor(this.cellH * 0.84);
    const totalRows = symbols.length * RENDER_REPEAT;
    for (let row = 0; row < totalRows; row += 1) {
      const symId = symbols[row % symbols.length]!;
      const variants = SLOT_SPRITE_KEYS[symId];
      const variantKey = variants[row % variants.length]!;
      const img = this.add.image(0, row * this.cellH, variantKey).setOrigin(0.5);
      const baseDim = Math.max(img.width, img.height) || targetSize;
      img.setScale(targetSize / baseDim);
      inner.add(img);
    }

    inner.y = -k * this.cellH;
    while (inner.y > 0) {
      inner.y -= cycle;
    }
    while (inner.y < -cycle) {
      inner.y += cycle;
    }

    this.attachTvFx(w, h, cx, cy);

    if (!landed && this.slotRef.reelsSpinning) {
      this.startSpin();
    }

    this.syncFromState(this.slotRef);
  }

  shutdown(): void {
    this.stopSpin();
    if (gatchaReelScenes[this.columnIndex] === this) {
      gatchaReelScenes[this.columnIndex] = null;
    }
  }

  private attachTvFx(w: number, h: number, cx: number, cy: number): void {
    const stagger = this.columnIndex * 0.21;

    const flicker = this.add.rectangle(cx, cy, w, h, 0xb6a8ff, 0).setDepth(8);
    flicker.setBlendMode(Phaser.BlendModes.SCREEN);
    this.tweens.add({
      targets: flicker,
      alpha: { from: 0, to: 0.06 },
      duration: 90,
      ease: "Sine.easeInOut",
      yoyo: true,
      repeat: -1,
      repeatDelay: 1300 + stagger * 800,
    });

    const sweep = this.add.rectangle(cx, -2, w, 1, 0xffffff, 0.55).setDepth(9);
    sweep.setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({
      targets: sweep,
      y: h + 2,
      duration: 1900,
      ease: "Linear",
      delay: stagger * 1200,
      loop: -1,
      loopDelay: 2400 + stagger * 1500,
    });

    const phosphor = this.add.rectangle(cx, cy, w, h, 0x1f1330, 0.18).setDepth(10);
    phosphor.setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.tweens.add({
      targets: phosphor,
      alpha: { from: 0.14, to: 0.22 },
      duration: 2400 + stagger * 600,
      ease: "Sine.easeInOut",
      yoyo: true,
      repeat: -1,
    });
  }

  private startSpin(): void {
    this.stopSpin();
    const inner = this.reelInner;
    const cycle = this.cellH * SLOT_SYMBOL_ORDER.length * STRIP_REPEAT;

    // A previous land() may have parked inner.y outside [-cycle, 0] (the tween's
    // landing target lives in the extended strip span). Renormalize before
    // resuming the spin so the wrap-when->0 invariant holds again.
    while (inner.y > 0) {
      inner.y -= cycle;
    }
    while (inner.y < -cycle) {
      inner.y += cycle;
    }

    this.spinTimer = this.time.addEvent({
      delay: 14,
      loop: true,
      callback: () => {
        inner.y += 8;
        while (inner.y > 0) {
          inner.y -= cycle;
        }
      },
    });
  }

  private stopSpin(): void {
    this.spinTimer?.remove(false);
    this.spinTimer = null;
  }

  private land(symbol: SlotSymbolId): void {
    const inner = this.reelInner;
    const symbols = this.stripSymbolIds;
    this.stopSpin();
    playReelStop(this.game, this.columnIndex);

    // Find the closest occurrence of `symbol` inside the rendered (doubled)
    // strip, not the global periodic continuation. The previous indexOf+wrap
    // math could land at strip-y positions that no rendered row covers, leaving
    // the reel blank after the 280ms tween.
    const cellH = this.cellH;
    const totalRows = symbols.length * RENDER_REPEAT;
    let bestTargetY = inner.y;
    let bestDist = Infinity;
    for (let r = 0; r < totalRows; r += 1) {
      if (symbols[r % symbols.length] !== symbol) {
        continue;
      }
      const candidateY = -r * cellH;
      const dist = Math.abs(candidateY - inner.y);
      if (dist < bestDist) {
        bestDist = dist;
        bestTargetY = candidateY;
      }
    }

    this.tweens.add({
      targets: inner,
      y: bestTargetY,
      duration: 280,
      ease: "Cubic.easeOut",
    });
  }

  syncFromState(slot: SlotMachineState): void {
    this.slotRef = slot;
    const i = this.columnIndex;
    const stopped = slot.reelsStoppedMask[i];
    const wasStopped = this.lastStopped;

    if (stopped && !wasStopped) {
      this.land(slot.displaySymbols[i]!);
    } else if (!stopped && slot.reelsSpinning && !this.spinTimer) {
      this.startSpin();
    }

    this.lastStopped = stopped;
  }
}

function estimatedColumnSize(host: HTMLElement): { w: number; h: number } {
  const grid = host.closest(".slot-machine__reels--phaser-grid");
  const gapPx = 7;
  const columns = 3;
  if (grid) {
    const gr = grid.getBoundingClientRect();
    const gw = Math.floor(gr.width);
    if (gw >= PHASER_MIN_DRAW_SIZE * columns) {
      const colW = Math.max(PHASER_MIN_DRAW_SIZE, Math.floor((gw - gapPx * (columns - 1)) / columns));
      const colH = Math.max(PHASER_MIN_DRAW_SIZE, Math.min(200, Math.ceil(colW * 1.12)));
      return { w: colW, h: colH };
    }
  }
  return { w: 106, h: 120 };
}

function readHostDrawSize(host: HTMLElement, _appRoot: HTMLElement): { w: number; h: number } {
  const rect = host.getBoundingClientRect();
  const rw = Math.floor(rect.width);
  const rh = Math.floor(rect.height);
  if (rw >= PHASER_MIN_DRAW_SIZE && rh >= PHASER_MIN_DRAW_SIZE) {
    return { w: rw, h: rh };
  }

  const est = estimatedColumnSize(host);
  return clampPhaserBootSize(host.clientWidth || est.w, host.clientHeight || est.h, est.w, est.h);
}

function observeReelHostResize(host: HTMLElement, appRoot: HTMLElement, index: number): void {
  if (typeof ResizeObserver === "undefined") {
    return;
  }

  const observer = new ResizeObserver(() => {
    const pending = gatchaReelResizeFrames[index];
    if (pending !== null) {
      cancelAnimationFrame(pending);
    }
    gatchaReelResizeFrames[index] = requestAnimationFrame(() => {
      gatchaReelResizeFrames[index] = null;
      applyReelHostResize(host, appRoot, index);
    });
  });
  observer.observe(host);
  gatchaReelObservers[index] = observer;
}

function applyReelHostResize(host: HTMLElement, appRoot: HTMLElement, index: number): void {
  const game = gatchaReelGames[index];
  if (!game) {
    return;
  }

  const { w, h } = readHostDrawSize(host, appRoot);
  if (w === game.scale.width && h === game.scale.height) {
    return;
  }

  game.scale.resize(w, h);

  const snapshot = gatchaLatestSnapshot;
  if (!snapshot) {
    return;
  }

  game.scene.stop("GatchaOneReel");
  game.scene.start("GatchaOneReel", {
    slot: snapshot,
    columnIndex: index as 0 | 1 | 2,
  });
}

export function syncGatchaReelsPhaser(appRoot: HTMLElement, state: AppState): void {
  if (state.activeTab !== "gatcha") {
    return;
  }

  const hosts: HTMLElement[] = [];
  for (let i = 0; i < REEL_COUNT; i += 1) {
    const el = appRoot.querySelector<HTMLElement>(
      `[data-phaser-host="gatcha-reel"][data-reel-index="${i}"]`,
    );
    if (el === null) {
      return;
    }
    hosts.push(el);
  }

  destroyGatchaReelsPhaser();

  const snapshot: SlotMachineState = cloneSlotSnapshot(state.gatchaSlot);
  gatchaLatestSnapshot = snapshot;

  const boot = (): void => {
    for (let i = 0; i < REEL_COUNT; i += 1) {
      const host = hosts[i]!;
      const { w, h } = readHostDrawSize(host, appRoot);

      const game = new Phaser.Game({
        // CANVAS avoids mobile multi-WebGL framebuffer failures (gatcha ambience is already CANVAS).
        type: Phaser.CANVAS,
        parent: host,
        width: w,
        height: h,
        transparent: true,
        banner: false,
        audio: {
          disableWebAudio: false,
        },
        render: {
          roundPixels: true,
        },
        scale: {
          mode: Phaser.Scale.NONE,
          width: w,
          height: h,
          autoCenter: Phaser.Scale.NO_CENTER,
        },
      });

      gatchaReelGames[i] = game;

      game.scene.add("GatchaOneReel", GatchaOneReelScene, false);
      game.scene.start("GatchaOneReel", { slot: snapshot, columnIndex: i as 0 | 1 | 2 });

      observeReelHostResize(host, appRoot, i);
    }

    bindGatchaAudioAfterGesture(appRoot);

    if (snapshot.reelsSpinning && snapshot.spinId !== null) {
      const g0 = gatchaReelGames[0];
      if (g0) {
        playSpinStart(g0);
      }
    }
  };

  requestAnimationFrame(() => {
    requestAnimationFrame(boot);
  });
}
