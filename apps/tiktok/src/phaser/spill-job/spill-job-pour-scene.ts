import Phaser from "phaser";

import type { SpillJobRoundMetrics } from "../../app-types";
import { computeFlowRate } from "./spill-job-flow";
import type { SpillJudgeResult } from "./spill-job-scoring";
import { spillJudge } from "./spill-job-scoring";

/** Registry payload key — boot sets this before adding the scene. */
export const SPILL_JOB_REGISTRY_KEY = "spillJobPourPayload";

export interface SpillJobPourStrings {
  capHint: string;
  capProgress: string;
  cutsceneCaption: string;
  cutsceneSkip: string;
  pourHint: string;
  perfect: string;
  good: string;
  bad: string;
  overflow: string;
}

export interface SpillJobPourPayload {
  targetFill01: number;
  capSwipesNeeded?: number;
  pourSpeed?: number;
  strings: SpillJobPourStrings;
  completeRound: (metrics: SpillJobRoundMetrics) => void;
}

interface InnerGlass {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class SpillJobPourScene extends Phaser.Scene {
  private fill01 = 0;
  private isPouring = false;
  private roundLocked = false;
  private liquidG: Phaser.GameObjects.Graphics | null = null;
  private streamG: Phaser.GameObjects.Graphics | null = null;
  private bandG: Phaser.GameObjects.Graphics | null = null;
  private glassG: Phaser.GameObjects.Graphics | null = null;
  private feedbackText: Phaser.GameObjects.Text | null = null;
  private hintText: Phaser.GameObjects.Text | null = null;
  private bottle: Phaser.GameObjects.Container | null = null;
  private bottleHitZone: Phaser.GameObjects.Zone | null = null;
  private wavePhase = 0;
  private inner: InnerGlass | null = null;
  private targetFill01 = 0.82;
  private currentFlowRate = 0;
  private currentTiltDeg = 0;
  private activePointerId: number | null = null;
  private dragAnchorY = 0;
  private dragAnchorDeg = 0;
  private roundStartedAtMs: number | null = null;
  private bottleLip = { x: 0, y: 0 };
  private streamTarget = { x: 0, y: 0 };

  constructor() {
    super({ key: "SpillJobPour" });
  }

  create(): void {
    const payload = this.game.registry.get(SPILL_JOB_REGISTRY_KEY) as SpillJobPourPayload | undefined;
    if (!payload) {
      return;
    }

    this.targetFill01 = payload.targetFill01;

    const w = this.scale.width;
    const h = this.scale.height;
    const cx = w * 0.5;
    const gh = Math.min(h * 0.62, 340);
    const gw = Math.max(84, Math.min(w * 0.42, 118));
    const glassLeft = cx - gw * 0.5;
    const glassTop = Math.max(48, h * 0.1);
    const inset = Math.max(10, gw * 0.08);

    this.inner = {
      x: glassLeft + inset,
      y: glassTop + inset,
      w: gw - inset * 2,
      h: gh - inset * 2,
    };

    const inner = this.inner;

    this.bandG = this.add.graphics().setDepth(1);
    this.drawBand(inner, this.targetFill01);

    this.liquidG = this.add.graphics().setDepth(0);
    this.streamG = this.add.graphics().setDepth(3);

    this.glassG = this.add.graphics().setDepth(2);
    this.glassG.lineStyle(3.2, 0xe8d4f0, 0.92);
    this.glassG.strokeRoundedRect(glassLeft + 1, glassTop + 1, gw - 2, gh - 2, 14);

    this.streamTarget = {
      x: inner.x + inner.w * 0.5,
      y: inner.y + 6,
    };

    this.createBottle(w, h, glassTop, gw);

    this.hintText = this.add
      .text(cx, Math.max(14, h * 0.06), payload.strings.pourHint, {
        fontFamily: '"Avenir Next", "Segoe UI", system-ui, sans-serif',
        fontSize: `${Math.min(20, Math.max(13, Math.floor(Math.min(w, h) * 0.045)))}px`,
        color: "#ffe8ff",
        align: "center",
        wordWrap: { width: w * 0.86 },
      })
      .setOrigin(0.5, 0)
      .setDepth(5);

    this.feedbackText = this.add
      .text(cx, glassTop + gh + 22, "", {
        fontFamily: '"Avenir Next", "Segoe UI", system-ui, sans-serif',
        fontSize: `${Math.min(26, Math.max(16, Math.floor(Math.min(w, h) * 0.058)))}px`,
        color: "#ffe8ff",
      })
      .setOrigin(0.5, 0)
      .setDepth(4)
      .setAlpha(0);

    this.input.addPointer(1);
    this.bottleHitZone?.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      this.beginPour(pointer);
    });
    this.input.on("pointermove", this.onPointerMove, this);
    this.input.on("pointerup", this.onPointerUp, this);
    this.input.on("pointerupoutside", this.onPointerUp, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off("pointermove", this.onPointerMove, this);
      this.input.off("pointerup", this.onPointerUp, this);
      this.input.off("pointerupoutside", this.onPointerUp, this);
    });
  }

  update(_time: number, delta: number): void {
    if (!this.inner) {
      return;
    }

    if (this.isPouring && !this.roundLocked) {
      this.fill01 += (this.currentFlowRate * delta) / 1000;
      /** Allow measurable overflow vs rim for verdict. */
      this.fill01 = Math.min(this.fill01, 1.18);
    }

    this.wavePhase += delta * 0.005;
    this.drawLiquid(this.inner);
    this.drawStream();
  }

  private createBottle(w: number, h: number, glassTop: number, gw: number): void {
    const lipX = w * 0.5 - gw * 0.08;
    const lipY = Math.max(74, glassTop + 18);
    const bodyW = Math.max(74, Math.min(w * 0.34, 96));
    const bodyH = Math.min(h * 0.38, 128);
    const neckH = 40;

    this.bottleLip = { x: lipX, y: lipY };

    const bottle = this.add.container(lipX, lipY).setDepth(3);
    const glass = this.add.graphics();
    glass.fillStyle(0xeaf3ff, 0.92);
    glass.fillRoundedRect(-bodyW * 0.5, -(bodyH + neckH), bodyW, bodyH, 12);
    glass.fillStyle(0xffffff, 0.16);
    glass.fillRect(-bodyW * 0.28, -(bodyH + neckH) + 12, bodyW * 0.16, bodyH - 26);
    glass.fillStyle(0xeaf3ff, 0.92);
    glass.fillTriangle(
      -bodyW * 0.34,
      -neckH,
      bodyW * 0.34,
      -neckH,
      0,
      -(neckH + 28),
    );
    glass.fillRoundedRect(-bodyW * 0.14, -neckH, bodyW * 0.28, neckH, 4);
    glass.fillStyle(0x1f1a2e, 0.88);
    glass.fillRect(-bodyW * 0.5 + 4, -(bodyH * 0.54 + neckH), bodyW - 8, bodyH * 0.24);
    glass.lineStyle(1.4, 0xffd5a8, 0.92);
    glass.strokeRect(-bodyW * 0.5 + 4.5, -(bodyH * 0.54 + neckH) + 0.5, bodyW - 9, bodyH * 0.24 - 1);
    glass.fillStyle(0xfff6df, 0.92);
    glass.fillCircle(0, 0, 5);
    bottle.add(glass);
    this.bottle = bottle;

    const hitZone = this.add
      .zone(lipX, lipY - (bodyH + neckH) * 0.5, bodyW * 1.25, bodyH + neckH + 20)
      .setRectangleDropZone(bodyW * 1.25, bodyH + neckH + 20)
      .setInteractive({ useHandCursor: true })
      .setDepth(4);
    this.bottleHitZone = hitZone;
  }

  private beginPour(pointer: Phaser.Input.Pointer): void {
    if (this.roundLocked || !this.inner || !this.bottle) {
      return;
    }
    this.tweens.killTweensOf(this.bottle);
    this.activePointerId = pointer.id;
    this.dragAnchorY = pointer.y;
    this.dragAnchorDeg = this.currentTiltDeg;
    if (this.roundStartedAtMs === null) {
      this.roundStartedAtMs = this.time.now;
    }
    this.isPouring = true;
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (
      !this.isPouring ||
      this.roundLocked ||
      this.activePointerId === null ||
      pointer.id !== this.activePointerId ||
      !this.bottle
    ) {
      return;
    }

    const dy = pointer.y - this.dragAnchorY;
    const nextTiltDeg = Phaser.Math.Clamp(this.dragAnchorDeg + dy * 0.45, 0, 120);
    this.currentTiltDeg = nextTiltDeg;
    this.bottle.rotation = Phaser.Math.DegToRad(nextTiltDeg);

    const payload = this.game.registry.get(SPILL_JOB_REGISTRY_KEY) as SpillJobPourPayload | undefined;
    const multiplier = payload?.pourSpeed ?? 1;
    this.currentFlowRate = computeFlowRate(nextTiltDeg) * multiplier;
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (!this.isPouring || this.activePointerId === null || pointer.id !== this.activePointerId) {
      return;
    }
    const payload = this.game.registry.get(SPILL_JOB_REGISTRY_KEY) as SpillJobPourPayload | undefined;
    this.isPouring = false;
    this.activePointerId = null;
    this.currentFlowRate = 0;
    this.resetBottleTilt();
    if (payload) {
      this.finishPour(payload);
    }
  }

  private resetBottleTilt(): void {
    if (!this.bottle) {
      this.currentTiltDeg = 0;
      return;
    }
    this.tweens.killTweensOf(this.bottle);
    this.tweens.add({
      targets: this.bottle,
      rotation: 0,
      duration: 220,
      ease: "Sine.Out",
      onUpdate: () => {
        if (!this.bottle) {
          return;
        }
        this.currentTiltDeg = Phaser.Math.RadToDeg(this.bottle.rotation);
      },
      onComplete: () => {
        this.currentTiltDeg = 0;
      },
    });
  }

  private drawBand(inner: InnerGlass, targetFill: number): void {
    if (!this.bandG) {
      return;
    }

    this.bandG.clear();
    const bandH = inner.h * 0.092;
    const centerFromBottom = inner.h * targetFill;
    const bandTop = inner.y + inner.h - centerFromBottom - bandH * 0.52;

    this.bandG.fillStyle(0xffc14a, 0.32);
    this.bandG.fillRect(inner.x, bandTop, inner.w, bandH);
    this.bandG.lineStyle(2, 0xffe08a, 0.92);
    this.bandG.strokeRect(inner.x + 1, bandTop + 1, inner.w - 2, bandH - 2);
  }

  private drawLiquid(inner: InnerGlass): void {
    if (!this.liquidG) {
      return;
    }

    this.liquidG.clear();
    if (this.fill01 <= 0.002) {
      return;
    }

    const lh = inner.h * Math.min(this.fill01, 1.25);
    const bottom = inner.y + inner.h;
    const wave = Math.sin(this.wavePhase) * 4;
    const top = bottom - lh + wave * 0.35;

    this.liquidG.fillStyle(0x3fa8ff, 0.9);
    this.liquidG.fillRect(inner.x, top, inner.w, bottom - top);
    /** Top highlight */
    this.liquidG.fillStyle(0xa8dcff, 0.42);
    this.liquidG.fillRect(inner.x, top, inner.w, Math.min(14, lh * 0.18));
  }

  private drawStream(): void {
    if (!this.streamG) {
      return;
    }
    this.streamG.clear();
    if (this.currentFlowRate <= 0.001) {
      return;
    }

    const width = Phaser.Math.Clamp(2 + this.currentFlowRate * 7, 2, 12);
    const alpha = Phaser.Math.Clamp(0.42 + Math.sin(this.wavePhase * 1.8) * 0.12 + this.currentFlowRate * 0.24, 0.35, 0.92);
    const start = this.getBottleStreamOrigin();
    const cpOffset = Math.sin(this.wavePhase * 1.3) * 6;
    const midX = (start.x + this.streamTarget.x) * 0.5 + cpOffset;
    const midY = start.y + (this.streamTarget.y - start.y) * 0.35;

    this.streamG.lineStyle(width, 0xa8dcff, alpha);
    this.streamG.beginPath();
    this.streamG.moveTo(start.x, start.y);
    this.streamG.lineTo(midX, midY);
    this.streamG.lineTo(this.streamTarget.x, this.streamTarget.y);
    this.streamG.strokePath();
  }

  private getBottleStreamOrigin(): Phaser.Math.Vector2 {
    const offset = new Phaser.Math.Vector2(6, 0);
    offset.rotate(Phaser.Math.DegToRad(this.currentTiltDeg));
    return offset.add(new Phaser.Math.Vector2(this.bottleLip.x, this.bottleLip.y));
  }

  private finishPour(payload: SpillJobPourPayload): void {
    if (this.roundLocked) {
      return;
    }
    /** Ignore noise taps with no meaningful pour. */
    if (this.fill01 < 0.04) {
      return;
    }
    this.roundLocked = true;
    const result = spillJudge(this.fill01, this.targetFill01);
    const label = result.overflow
      ? payload.strings.overflow
      : result.tier === "perfect"
        ? payload.strings.perfect
        : result.tier === "good"
          ? payload.strings.good
          : payload.strings.bad;

    this.feedbackText?.setText(label).setAlpha(1);

    const durationMs =
      this.roundStartedAtMs === null
        ? 0
        : Math.max(0, Math.round(this.time.now - this.roundStartedAtMs));
    const metrics: SpillJobRoundMetrics = {
      overflow: result.overflow,
      fillRatio: result.fill01,
      accuracyRatio: result.ratio,
      durationMs,
      rawTelemetry: {
        fill01: result.fill01,
        target01: result.target01,
        ratio: result.ratio,
        overflow: result.overflow,
      },
    };

    this.time.delayedCall(280, () => {
      payload.completeRound(metrics);
    });
  }
}
