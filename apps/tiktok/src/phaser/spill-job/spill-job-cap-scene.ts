import Phaser from "phaser";

import { interpolate } from "../../i18n/catalog";
import type { SpillJobPourPayload } from "./spill-job-pour-scene";
import { SPILL_JOB_REGISTRY_KEY } from "./spill-job-pour-scene";

/** Min absolute leftward delta (px) to count a swipe. */
const SWIPE_DX_PX = 48;
/** Max vertical drift (px) before the gesture is rejected as a non-horizontal swipe. */
const SWIPE_DY_PX = 36;
/** Max gesture duration (ms) — slow drags are rejected. */
const SWIPE_DT_MS = 600;
/** Default number of left-swipes required before the cap pops. */
const DEFAULT_CAP_SWIPES_NEEDED = 4;
/** Fizz-burst duration (ms) before we transition to the cutscene. */
const FIZZ_BURST_MS = 350;

interface SwipeAnchor {
  startX: number;
  startY: number;
  startedAt: number;
}

/**
 * Phase A of the bar-pour mini-game: the player swipes leftward across a capped
 * sparkling-water bottle. Each accepted swipe loosens the cap one notch; once the
 * progress bar fills, the cap pops with a fizz burst and the scene hands off to
 * `SpillJobCutscene`.
 */
export class SpillJobCapScene extends Phaser.Scene {
  private bottleBody: Phaser.GameObjects.Graphics | null = null;
  private cap: Phaser.GameObjects.Container | null = null;
  private capRestX = 0;
  private capRestY = 0;
  private progressTrack: Phaser.GameObjects.Graphics | null = null;
  private progressFill: Phaser.GameObjects.Graphics | null = null;
  private progressBounds = { x: 0, y: 0, w: 0, h: 0 };
  private hintText: Phaser.GameObjects.Text | null = null;
  private progressText: Phaser.GameObjects.Text | null = null;
  private capSwipesNeeded = DEFAULT_CAP_SWIPES_NEEDED;
  private capSwipesDone = 0;
  private capPopped = false;
  private progressTemplate = "{done}/{total}";
  private activeSwipe = new Map<number, SwipeAnchor>();

  constructor() {
    super({ key: "SpillJobCap" });
  }

  create(): void {
    const payload = this.game.registry.get(SPILL_JOB_REGISTRY_KEY) as SpillJobPourPayload | undefined;
    const needed = payload?.capSwipesNeeded;
    if (typeof needed === "number" && Number.isFinite(needed) && needed > 0) {
      this.capSwipesNeeded = Math.max(1, Math.floor(needed));
    } else {
      this.capSwipesNeeded = DEFAULT_CAP_SWIPES_NEEDED;
    }
    this.progressTemplate = payload?.strings.capProgress ?? "{done}/{total}";
    this.capSwipesDone = 0;
    this.capPopped = false;
    this.activeSwipe.clear();

    const w = this.scale.width;
    const h = this.scale.height;
    const cx = w * 0.5;

    /** Hint copy at the top. */
    const hintFontSize = `${Math.min(20, Math.max(13, Math.floor(Math.min(w, h) * 0.045)))}px`;
    this.hintText = this.add
      .text(cx, Math.max(14, h * 0.06), payload?.strings.capHint ?? "Swipe left to pop the cap.", {
        fontFamily: '"Avenir Next", "Segoe UI", system-ui, sans-serif',
        fontSize: hintFontSize,
        color: "#ffe8ff",
        align: "center",
        wordWrap: { width: w * 0.86 },
      })
      .setOrigin(0.5, 0)
      .setDepth(5);

    /** Bottle body — vertical, soft cyan. */
    const bw = Math.max(76, Math.min(w * 0.36, 110));
    const bh = Math.min(h * 0.5, 240);
    const bx = cx - bw * 0.5;
    const by = Math.max(72, h * 0.22);

    const body = this.add.graphics().setDepth(1);
    body.fillStyle(0x9fdcff, 0.92);
    body.fillRoundedRect(bx, by, bw, bh, 14);
    /** Label band */
    body.fillStyle(0xfdfdfd, 0.85);
    body.fillRect(bx + 4, by + bh * 0.42, bw - 8, bh * 0.22);
    body.lineStyle(2, 0xc7e9ff, 0.7);
    body.strokeRect(bx + 4, by + bh * 0.42, bw - 8, bh * 0.22);
    /** Neck */
    const neckW = bw * 0.42;
    const neckH = 22;
    body.fillStyle(0x9fdcff, 0.92);
    body.fillRoundedRect(cx - neckW * 0.5, by - neckH, neckW, neckH, 4);
    this.bottleBody = body;

    /** Cap container so we can rotate / translate / pop it as a unit. */
    const capW = neckW + 6;
    const capH = 18;
    const capCenterX = cx;
    const capCenterY = by - neckH - capH * 0.5;
    const cap = this.add.container(capCenterX, capCenterY).setDepth(3);

    const capGfx = this.add.graphics();
    capGfx.fillStyle(0x4d2c1a, 1);
    capGfx.fillRoundedRect(-capW * 0.5, -capH * 0.5, capW, capH, 4);
    capGfx.fillStyle(0x2a1810, 0.9);
    capGfx.fillRect(-capW * 0.5, capH * 0.5 - 3, capW, 3);
    capGfx.lineStyle(1.2, 0xfff0d8, 0.55);
    for (let i = 1; i < 4; i += 1) {
      const ridgeX = -capW * 0.5 + (i * capW) / 4;
      capGfx.beginPath();
      capGfx.moveTo(ridgeX, -capH * 0.5 + 2);
      capGfx.lineTo(ridgeX, capH * 0.5 - 2);
      capGfx.strokePath();
    }
    cap.add(capGfx);
    this.cap = cap;
    this.capRestX = capCenterX;
    this.capRestY = capCenterY;

    /** Progress strip below bottle. */
    const tw = Math.min(w * 0.62, 220);
    const th = 14;
    const tx = cx - tw * 0.5;
    const ty = by + bh + 28;
    this.progressBounds = { x: tx, y: ty, w: tw, h: th };

    const track = this.add.graphics().setDepth(1);
    track.fillStyle(0x2a1a26, 0.9);
    track.fillRoundedRect(tx, ty, tw, th, 6);
    track.lineStyle(1.5, 0xffe08a, 0.6);
    track.strokeRoundedRect(tx + 0.5, ty + 0.5, tw - 1, th - 1, 6);
    this.progressTrack = track;

    this.progressFill = this.add.graphics().setDepth(2);
    this.redrawProgress();

    this.progressText = this.add
      .text(cx, ty + th + 8, this.formatProgress(), {
        fontFamily: '"Avenir Next", "Segoe UI", system-ui, sans-serif',
        fontSize: "12px",
        color: "#ffe08a",
      })
      .setOrigin(0.5, 0)
      .setDepth(3);

    /** Pointer wiring — judge swipes on pointerup. */
    this.input.addPointer(2);
    this.input.on("pointerdown", this.onPointerDown, this);
    this.input.on("pointerup", this.onPointerUp, this);
    this.input.on("pointerupoutside", this.onPointerUp, this);
    this.input.on("pointercancel", this.onPointerCancel, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off("pointerdown", this.onPointerDown, this);
      this.input.off("pointerup", this.onPointerUp, this);
      this.input.off("pointerupoutside", this.onPointerUp, this);
      this.input.off("pointercancel", this.onPointerCancel, this);
      this.activeSwipe.clear();
    });
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.capPopped) {
      return;
    }
    this.activeSwipe.set(pointer.id, {
      startX: pointer.x,
      startY: pointer.y,
      startedAt: pointer.downTime || performance.now(),
    });
  }

  private onPointerCancel(pointer: Phaser.Input.Pointer): void {
    this.activeSwipe.delete(pointer.id);
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    const anchor = this.activeSwipe.get(pointer.id);
    this.activeSwipe.delete(pointer.id);
    if (!anchor || this.capPopped) {
      return;
    }

    const dx = pointer.x - anchor.startX;
    const dy = pointer.y - anchor.startY;
    const dt = (pointer.upTime || performance.now()) - anchor.startedAt;

    if (dx > -SWIPE_DX_PX) {
      return;
    }
    if (Math.abs(dy) > SWIPE_DY_PX) {
      return;
    }
    if (dt > SWIPE_DT_MS || dt < 0) {
      return;
    }

    this.registerCapSwipe();
  }

  private registerCapSwipe(): void {
    this.capSwipesDone = Math.min(this.capSwipesNeeded, this.capSwipesDone + 1);
    this.redrawProgress();
    this.progressText?.setText(this.formatProgress());
    this.kickCap();

    if (this.capSwipesDone >= this.capSwipesNeeded) {
      this.popCap();
    }
  }

  private kickCap(): void {
    if (!this.cap) {
      return;
    }
    /** Kill any in-flight tweens on the cap so kicks don't compound. */
    this.tweens.killTweensOf(this.cap);
    const cap = this.cap;
    this.tweens.add({
      targets: cap,
      x: this.capRestX - 8,
      angle: -12,
      duration: 90,
      ease: "Sine.Out",
      yoyo: true,
      onComplete: () => {
        cap.x = this.capRestX;
        cap.angle = 0;
      },
    });
  }

  private redrawProgress(): void {
    if (!this.progressFill) {
      return;
    }
    const { x, y, w, h } = this.progressBounds;
    const ratio = this.capSwipesDone / this.capSwipesNeeded;
    const fillW = Math.max(0, w * ratio);
    this.progressFill.clear();
    if (fillW <= 0) {
      return;
    }
    this.progressFill.fillStyle(0xffa64d, 0.95);
    this.progressFill.fillRoundedRect(x, y, fillW, h, 6);
    this.progressFill.fillStyle(0xffe8c8, 0.55);
    this.progressFill.fillRect(x, y, fillW, Math.min(4, h * 0.4));
  }

  private formatProgress(): string {
    return interpolate(this.progressTemplate, {
      done: this.capSwipesDone,
      total: this.capSwipesNeeded,
    });
  }

  private popCap(): void {
    if (this.capPopped) {
      return;
    }
    this.capPopped = true;
    this.activeSwipe.clear();

    if (this.cap) {
      this.tweens.killTweensOf(this.cap);
      this.tweens.add({
        targets: this.cap,
        y: this.capRestY - 90,
        x: this.capRestX + 32,
        angle: 220,
        alpha: 0,
        duration: FIZZ_BURST_MS,
        ease: "Cubic.Out",
      });
    }

    this.spawnFizz();

    this.time.delayedCall(FIZZ_BURST_MS, () => {
      this.scene.start("SpillJobCutscene");
    });
  }

  private spawnFizz(): void {
    /** Lazily build a 1×1 white texture for fizz droplets. */
    const key = "spill-job-fizz-dot";
    if (!this.textures.exists(key)) {
      const gfx = this.add.graphics();
      gfx.fillStyle(0xffffff, 1);
      gfx.fillCircle(3, 3, 3);
      gfx.generateTexture(key, 6, 6);
      gfx.destroy();
    }

    const originX = this.capRestX;
    const originY = this.capRestY + 4;
    const dropCount = 18;
    for (let i = 0; i < dropCount; i += 1) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * (Math.PI * 0.7);
      const distance = 40 + Math.random() * 80;
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance;
      const drop = this.add.image(originX, originY, key).setDepth(4);
      drop.setScale(0.6 + Math.random() * 0.7);
      drop.setAlpha(0.9);
      drop.setTint(Math.random() < 0.5 ? 0xffffff : 0xffe8c8);
      this.tweens.add({
        targets: drop,
        x: originX + dx,
        y: originY + dy + 18,
        alpha: 0,
        scale: 0.2,
        duration: FIZZ_BURST_MS,
        ease: "Cubic.Out",
        onComplete: () => drop.destroy(),
      });
    }
  }
}
