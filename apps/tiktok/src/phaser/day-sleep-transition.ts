import Phaser from "phaser";
import type { AppLocale } from "../app-types";
import { clampPhaserBootSize } from "./phaser-boot-helpers";

let transitionBusy = false;
let transitionGame: Phaser.Game | null = null;
let transitionWrap: HTMLDivElement | null = null;

export function destroyDaySleepPhaser(): void {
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

function labelForDay(day: number, locale: AppLocale): string {
  if (locale === "zh") {
    return `第 ${day} 天`;
  }
  return `DAY ${day}`;
}

/**
 * Full-screen overlay: night vignette + animated day title (wake-up transition).
 * Returns false if a transition is already running.
 */
export function playDaySleepTransition(day: number, locale: AppLocale, onComplete: () => void): boolean {
  if (transitionBusy) {
    return false;
  }

  if (typeof document === "undefined") {
    onComplete();
    return true;
  }

  transitionBusy = true;

  const wrap = document.createElement("div");
  wrap.className = "day-sleep-transition";
  wrap.setAttribute("aria-hidden", "true");
  wrap.style.position = "fixed";
  wrap.style.inset = "0";
  wrap.style.zIndex = "99998";
  wrap.style.pointerEvents = "auto";
  wrap.style.touchAction = "none";
  document.body.appendChild(wrap);
  transitionWrap = wrap;

  const finish = (): void => {
    transitionBusy = false;
    onComplete();
  };

  try {
    const TransitionScene = class extends Phaser.Scene {
      constructor() {
        super({ key: "DaySleepTransition" });
      }

      create(): void {
        const { width, height } = this.scale;
        const cx = width * 0.5;
        const cy = height * 0.42;
        const title = labelForDay(day, locale);

        const backdrop = this.add.rectangle(cx, cy + height * 0.06, width + 80, height + 120, 0x0c0618, 1);
        backdrop.setDepth(0);

        const glow = this.add.circle(cx, cy, 120, 0x6b4dff, 0.22);
        glow.setDepth(1);
        glow.setBlendMode(Phaser.BlendModes.ADD);

        this.tweens.add({
          targets: glow,
          scale: { from: 0.4, to: 1.35 },
          alpha: { from: 0.05, to: 0.35 },
          duration: 420,
          ease: "Sine.easeOut",
          yoyo: true,
          hold: 180,
        });

        const stars = this.add.graphics();
        stars.fillStyle(0xffffff, 0.9);
        for (let i = 0; i < 42; i += 1) {
          const sx = Math.random() * width;
          const sy = Math.random() * height * 0.55;
          const r = 0.6 + Math.random() * 1.2;
          stars.fillCircle(sx, sy, r);
        }
        stars.setDepth(2);
        stars.setAlpha(0.55);

        this.tweens.add({
          targets: stars,
          alpha: { from: 0.55, to: 0.15 },
          duration: 900,
          ease: "Sine.easeInOut",
        });

        const sub = this.add
          .text(cx, cy + (locale === "zh" ? 62 : 56), locale === "zh" ? "新的一天" : "A new day", {
            fontFamily: "system-ui, Segoe UI, sans-serif",
            fontSize: locale === "zh" ? "17px" : "15px",
            color: "rgba(230, 220, 255, 0.72)",
          })
          .setOrigin(0.5)
          .setDepth(4);
        sub.setAlpha(0);

        const main = this.add
          .text(cx, cy, title, {
            fontFamily: "system-ui, Segoe UI, sans-serif",
            fontSize: locale === "zh" ? "44px" : "40px",
            fontStyle: "900",
            color: "#f4edff",
            stroke: "#2a1f4a",
            strokeThickness: locale === "zh" ? 5 : 4,
          })
          .setOrigin(0.5)
          .setDepth(5);

        main.setScale(0.35);
        main.setAlpha(0);

        this.tweens.add({
          targets: main,
          scale: { from: 0.35, to: 1 },
          alpha: { from: 0, to: 1 },
          duration: 380,
          ease: "Back.easeOut",
          onComplete: () => {
            this.tweens.add({
              targets: sub,
              alpha: { from: 0, to: 1 },
              duration: 220,
              ease: "Sine.easeOut",
            });
          },
        });

        const veil = this.add.rectangle(cx, cy, width + 60, height + 60, 0x05030a, 0);
        veil.setDepth(10);

        this.tweens.add({
          targets: veil,
          alpha: { from: 0, to: 1 },
          duration: 340,
          ease: "Cubic.easeIn",
          delay: 880,
          onComplete: finish,
        });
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
