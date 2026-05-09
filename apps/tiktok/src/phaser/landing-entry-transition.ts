import Phaser from "phaser";
import { clampPhaserBootSize } from "./phaser-boot-helpers";

export type LandingEntryKind = "scratch" | "gatcha" | "blackjack" | "spill-job" | "off-books";

let transitionBusy = false;
let transitionGame: Phaser.Game | null = null;
let transitionWrap: HTMLDivElement | null = null;

const PALETTE = {
  scratch: {
    vignette: 0x160814,
    streak: 0xffc14a,
    burstTint: { min: 0xfff0d8, max: 0xff7aa8 },
  },
  gatcha: {
    vignette: 0x080a18,
    streak: 0xff62d0,
    burstTint: { min: 0xff00aa, max: 0x00ffe8 },
  },
  blackjack: {
    vignette: 0x071612,
    streak: 0x4ade80,
    burstTint: { min: 0xc8ffd8, max: 0xffecd4 },
  },
  "spill-job": {
    vignette: 0x1a0f0c,
    streak: 0xffa64d,
    burstTint: { min: 0xffe8c8, max: 0xff6b35 },
  },
  "off-books": {
    vignette: 0x140a18,
    streak: 0xc77dff,
    burstTint: { min: 0xf0d8ff, max: 0x7a5cff },
  },
} as const;

/** Tear down the full-screen landing transition (game + overlay). Safe to call anytime. */
export function destroyLandingEntryPhaser(): void {
  if (transitionGame) {
    transitionGame.destroy(true);
    transitionGame = null;
  }
  if (transitionWrap) {
    transitionWrap.remove();
    transitionWrap = null;
  }
  transitionBusy = false;
}

function addSparkTexture(scene: Phaser.Scene): void {
  const gfx = scene.add.graphics();
  gfx.fillStyle(0xffffff, 1);
  gfx.fillCircle(5, 5, 5);
  gfx.generateTexture("landing-transition-spark", 10, 10);
  gfx.destroy();
}

/**
 * Full-screen Phaser overlay: burst + wipe before navigating away from the landing screen.
 * Returns false if a transition is already running (caller should ignore the click).
 */
export function playLandingEntryTransition(kind: LandingEntryKind, onComplete: () => void): boolean {
  if (transitionBusy) {
    return false;
  }

  if (typeof document === "undefined") {
    onComplete();
    return true;
  }

  transitionBusy = true;

  const wrap = document.createElement("div");
  wrap.className = "landing-entry-transition";
  wrap.setAttribute("aria-hidden", "true");
  wrap.style.position = "fixed";
  wrap.style.inset = "0";
  wrap.style.zIndex = "99999";
  wrap.style.pointerEvents = "auto";
  wrap.style.touchAction = "none";
  document.body.appendChild(wrap);
  transitionWrap = wrap;

  const colors = PALETTE[kind];
  /** Let `render()` swap DOM first (still covered by this overlay), then it removes the overlay — avoids a flash of the old screen. */
  const finish = (): void => {
    transitionBusy = false;
    onComplete();
  };

  try {
    const TransitionScene = class extends Phaser.Scene {
      constructor() {
        super({ key: "LandingEntryTransition" });
      }

      create(): void {
        addSparkTexture(this);
        const { width, height } = this.scale;
        const cx = width * 0.5;
        const cy = height * 0.5;

        const burst = this.add.particles(0, 0, "landing-transition-spark", {
          lifespan: { min: 160, max: 480 },
          speed: { min: 140, max: 420 },
          angle: { min: 0, max: 360 },
          scale: { start: 1.25, end: 0 },
          alpha: { start: 0.95, end: 0 },
          blendMode: Phaser.BlendModes.ADD,
          emitting: false,
          tint: colors.burstTint,
        });

        const count =
          kind === "gatcha"
            ? 150
            : kind === "blackjack"
              ? 95
              : kind === "spill-job" || kind === "off-books"
                ? 100
                : 120;
        burst.explode(count, cx, cy);

        const overlay = this.add.rectangle(cx, cy, width + 48, height + 48, colors.vignette, 0);
        overlay.setDepth(100);

        const overlayInMs =
          kind === "scratch" ? 400 : kind === "gatcha" ? 350 : kind === "spill-job" || kind === "off-books" ? 380 : 370;
        this.tweens.add({
          targets: overlay,
          alpha: { from: 0, to: 1 },
          duration: overlayInMs,
          ease: "Cubic.easeIn",
          delay: 50,
        });

        if (kind === "blackjack" || kind === "spill-job" || kind === "off-books") {
          const stripeColor =
            kind === "blackjack" ? 0x0f4228 : kind === "spill-job" ? 0x5c3010 : 0x3a1f55;
          const stripe = this.add.rectangle(-width * 0.45, cy, width * 0.38, height + 100, stripeColor, 0.62);
          stripe.setBlendMode(Phaser.BlendModes.ADD);
          stripe.setDepth(99);
          this.tweens.add({
            targets: stripe,
            x: width * 1.25,
            duration: 500,
            ease: "Quad.easeInOut",
          });
        }

        if (kind === "gatcha") {
          const scan = this.add.rectangle(cx, -40, width + 80, Math.max(48, height * 0.09), colors.streak, 0.38);
          scan.setBlendMode(Phaser.BlendModes.ADD);
          scan.setDepth(98);
          this.tweens.add({
            targets: scan,
            y: height + 60,
            duration: 480,
            ease: "Linear",
          });
        }

        if (kind === "scratch") {
          const ring = this.add.graphics();
          ring.lineStyle(8, colors.streak, 0.82);
          ring.strokeCircle(cx, cy, 36);
          ring.setDepth(97);
          ring.setBlendMode(Phaser.BlendModes.ADD);
          this.tweens.add({
            targets: ring,
            scaleX: { from: 0.35, to: 9 },
            scaleY: { from: 0.35, to: 9 },
            alpha: { from: 0.92, to: 0 },
            duration: 540,
            ease: "Cubic.easeOut",
          });
        }

        const totalMs = kind === "scratch" ? 580 : 560;
        this.time.delayedCall(totalMs, finish);
      }
    };

    const win = clampPhaserBootSize(window.innerWidth, window.innerHeight, 320, 480);

    transitionGame = new Phaser.Game({
      type: Phaser.CANVAS,
      parent: wrap,
      width: win.w,
      height: win.h,
      transparent: true,
      banner: false,
      scale: {
        mode: Phaser.Scale.NONE,
      },
      scene: TransitionScene,
    });
  } catch {
    finish();
  }

  return true;
}
