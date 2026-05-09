import Phaser from "phaser";

import type { SpillJobPourPayload } from "./spill-job-pour-scene";
import { SPILL_JOB_REGISTRY_KEY } from "./spill-job-pour-scene";

const CUTSCENE_DURATION_MS = 1200;

/**
 * Phase B: a short non-interactive bridge between the soda-cap pop and the vodka
 * pour. The soda bottle slides off-stage right while the vodka bottle slides in
 * from the left and tips into a pre-pour pose. A pointerdown anywhere skips.
 */
export class SpillJobCutsceneScene extends Phaser.Scene {
  private advanced = false;
  private skipTimer: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super({ key: "SpillJobCutscene" });
  }

  create(): void {
    this.advanced = false;

    const payload = this.game.registry.get(SPILL_JOB_REGISTRY_KEY) as SpillJobPourPayload | undefined;
    const w = this.scale.width;
    const h = this.scale.height;
    const cy = h * 0.55;

    /** Caption */
    const caption = payload?.strings.cutsceneCaption ?? "He sets the soda down. The vodka is in his hand.";
    const captionFontSize = `${Math.min(20, Math.max(13, Math.floor(Math.min(w, h) * 0.045)))}px`;
    const captionText = this.add
      .text(w * 0.5, Math.max(14, h * 0.06), caption, {
        fontFamily: '"Avenir Next", "Segoe UI", system-ui, sans-serif',
        fontSize: captionFontSize,
        color: "#ffe8ff",
        align: "center",
        wordWrap: { width: w * 0.86 },
      })
      .setOrigin(0.5, 0)
      .setDepth(5)
      .setAlpha(0);
    this.tweens.add({ targets: captionText, alpha: 1, duration: 220, ease: "Quad.Out" });

    /** Soda bottle (small, blue) — re-drawn here so we don't depend on Cap scene state. */
    const soda = this.makeSoda(w * 0.5, cy);
    /** Vodka bottle (taller, frosted) — slides in from the left. */
    const vodka = this.makeVodka(-w * 0.4, cy + 6);

    /** Soda exit: drift to the right edge over 600 ms. */
    this.tweens.add({
      targets: soda,
      x: w + soda.width * 0.6,
      angle: 8,
      duration: 600,
      ease: "Quad.In",
    });

    /** Vodka enter: slide to center and rock into pre-pour pose. */
    this.tweens.add({
      targets: vodka,
      x: w * 0.5,
      duration: 700,
      delay: 200,
      ease: "Quad.Out",
      onComplete: () => {
        this.tweens.add({
          targets: vodka,
          angle: -8,
          duration: 220,
          ease: "Sine.InOut",
        });
      },
    });

    /** Skip hint */
    const skipText = this.add
      .text(w * 0.5, h - Math.max(14, h * 0.08), payload?.strings.cutsceneSkip ?? "Tap to skip", {
        fontFamily: '"Avenir Next", "Segoe UI", system-ui, sans-serif',
        fontSize: "12px",
        color: "#ffe8c8",
      })
      .setOrigin(0.5, 1)
      .setDepth(5)
      .setAlpha(0.8);
    this.tweens.add({
      targets: skipText,
      alpha: { from: 0.55, to: 0.95 },
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.InOut",
    });

    /** Auto-advance after the cutscene budget. */
    this.skipTimer = this.time.delayedCall(CUTSCENE_DURATION_MS, () => this.advance());
    this.input.once("pointerdown", () => this.advance());

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.skipTimer?.remove(false);
      this.skipTimer = null;
    });
  }

  private advance(): void {
    if (this.advanced) {
      return;
    }
    this.advanced = true;
    this.skipTimer?.remove(false);
    this.skipTimer = null;
    this.scene.start("SpillJobPour");
  }

  private makeSoda(x: number, y: number): Phaser.GameObjects.Container {
    const w = 56;
    const h = 110;
    const container = this.add.container(x, y).setDepth(2);
    const g = this.add.graphics();
    g.fillStyle(0x9fdcff, 0.95);
    g.fillRoundedRect(-w * 0.5, -h * 0.5, w, h, 10);
    g.fillStyle(0xfdfdfd, 0.85);
    g.fillRect(-w * 0.5 + 3, -h * 0.05, w - 6, h * 0.22);
    g.fillStyle(0x4d2c1a, 1);
    g.fillRoundedRect(-w * 0.22, -h * 0.5 - 14, w * 0.44, 14, 3);
    container.add(g);
    /** Width is consulted by the exit tween. */
    Object.assign(container, { width: w });
    return container;
  }

  private makeVodka(x: number, y: number): Phaser.GameObjects.Container {
    const w = 64;
    const h = 150;
    const container = this.add.container(x, y).setDepth(3);
    const g = this.add.graphics();
    /** Frosted body */
    g.fillStyle(0xeaf3ff, 0.9);
    g.fillRoundedRect(-w * 0.5, -h * 0.5 + 18, w, h - 18, 10);
    /** Shoulder */
    g.fillStyle(0xeaf3ff, 0.9);
    g.fillTriangle(-w * 0.5 + 4, -h * 0.5 + 22, w * 0.5 - 4, -h * 0.5 + 22, 0, -h * 0.5 + 4);
    /** Neck */
    g.fillStyle(0xeaf3ff, 0.9);
    g.fillRoundedRect(-w * 0.16, -h * 0.5 - 10, w * 0.32, 22, 3);
    /** Label */
    g.fillStyle(0x1f1a2e, 0.85);
    g.fillRect(-w * 0.5 + 4, 0, w - 8, h * 0.28);
    g.lineStyle(1.5, 0xffd5a8, 0.85);
    g.strokeRect(-w * 0.5 + 4.5, 0.5, w - 9, h * 0.28 - 1);
    container.add(g);
    Object.assign(container, { width: w });
    return container;
  }
}
