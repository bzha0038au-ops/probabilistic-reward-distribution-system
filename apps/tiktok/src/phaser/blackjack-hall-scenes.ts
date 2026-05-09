import Phaser from "phaser";
import { isUiSoundMuted } from "../audio/ui-sounds";

function addDustAndSparkTextures(scene: Phaser.Scene): void {
  const dust = scene.add.graphics();
  dust.fillStyle(0xffffff, 1);
  dust.fillCircle(3, 3, 3);
  dust.generateTexture("dust", 6, 6);
  dust.destroy();

  const sparkGfx = scene.add.graphics();
  sparkGfx.fillStyle(0xffffff, 1);
  sparkGfx.fillCircle(5, 5, 5);
  sparkGfx.generateTexture("spark", 10, 10);
  sparkGfx.destroy();
}

function resumeWebAudio(game: Phaser.Game): AudioContext | null {
  const sound = game.sound;
  if (!("context" in sound)) {
    return null;
  }
  const ctx = sound.context;
  if (!ctx) {
    return null;
  }
  if (ctx.state === "suspended") {
    void ctx.resume();
  }
  return ctx;
}

/** Casino-hall chip tap — short bright partial + decay. */
function playChipClink(ctx: AudioContext): void {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(3600, t);
  osc.frequency.exponentialRampToValueAtTime(2100, t + 0.035);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.085);
}

/** Distant crowd / HVAC rumble — band-limited noise burst. */
function playRoomMurmur(ctx: AudioContext): void {
  const t = ctx.currentTime;
  const samples = Math.floor(ctx.sampleRate * 0.22);
  const buffer = ctx.createBuffer(1, samples, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < samples; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / samples);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 380;
  bp.Q.value = 0.9;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.028, t + 0.025);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  src.connect(bp);
  bp.connect(g);
  g.connect(ctx.destination);
  src.start(t);
  src.stop(t + 0.26);
}

/** Very quiet sub presence so the hall never feels “dead” on headphones. */
function playSubPresence(ctx: AudioContext): void {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.value = 92;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.018, t + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 1.5);
}

function scheduleHallAmbience(game: Phaser.Game, scene: Phaser.Scene): void {
  const ctx = resumeWebAudio(game);
  if (!ctx) {
    return;
  }

  const playRandomHallSfx = (): void => {
    if (isUiSoundMuted()) {
      return;
    }
    if (Math.random() < 0.58) {
      playChipClink(ctx);
    } else {
      playRoomMurmur(ctx);
    }
  };

  const scheduleNextAmbient = (): void => {
    scene.time.delayedCall(Phaser.Math.Between(2600, 5200), () => {
      playRandomHallSfx();
      scheduleNextAmbient();
    });
  };
  scheduleNextAmbient();

  scene.time.addEvent({
    delay: 6500,
    loop: true,
    callback: () => {
      if (isUiSoundMuted()) {
        return;
      }
      playSubPresence(ctx);
    },
  });

  /* Phaser layer is `pointer-events: none`; unlock audio from any document tap. */
  document.addEventListener(
    "pointerdown",
    () => {
      void resumeWebAudio(game);
    },
    { capture: true, once: true },
  );
}

function drawTableSilhouette(
  g: Phaser.GameObjects.Graphics,
  w: number,
  h: number,
  feltAlpha: number,
): void {
  g.clear();
  g.fillStyle(0x12081c, feltAlpha);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, Math.min(18, w * 0.08));
  g.lineStyle(2, 0xa855f7, 0.22);
  g.strokeRoundedRect(-w / 2, -h / 2, w, h, Math.min(18, w * 0.08));
  g.lineStyle(1.5, 0x2dd4bf, 0.12);
  g.beginPath();
  g.arc(0, -h * 0.38, w * 0.11, Math.PI * 1.08, Math.PI * 1.92, false);
  g.strokePath();
}

class BlackjackHallSilhouetteScene extends Phaser.Scene {
  constructor() {
    super({ key: "BlackjackHallSilhouette" });
  }

  create(): void {
    scheduleHallAmbience(this.game, this);

    const { width, height } = this.scale;

    const configs: Array<{ x: number; y: number; tableW: number; tableH: number; depth: number; phase: number }> =
      [
        { x: width * 0.52, y: height * 0.28, tableW: width * 0.62, tableH: height * 0.14, depth: 0, phase: 0 },
        { x: width * 0.42, y: height * 0.48, tableW: width * 0.74, tableH: height * 0.16, depth: 1, phase: 400 },
        { x: width * 0.55, y: height * 0.7, tableW: width * 0.82, tableH: height * 0.18, depth: 2, phase: 800 },
      ];

    for (const cfg of configs) {
      const holder = this.add.container(cfg.x, cfg.y);
      holder.setDepth(cfg.depth);

      const baseAlpha = 0.38 + cfg.depth * 0.07;
      const gfx = this.add.graphics();
      drawTableSilhouette(gfx, cfg.tableW, cfg.tableH, baseAlpha);
      holder.add(gfx);
      holder.setAlpha(0.94);

      this.tweens.add({
        targets: holder,
        y: cfg.y + (cfg.depth === 1 ? 5 : 3),
        duration: 2800 + cfg.phase,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

      this.tweens.add({
        targets: holder,
        x: cfg.x + (cfg.depth % 2 === 0 ? 6 : -5),
        duration: 4200 + cfg.phase,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

      this.tweens.add({
        targets: holder,
        scaleX: 1.03,
        scaleY: 1.03,
        duration: 3100 + cfg.phase,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

      this.tweens.add({
        targets: holder,
        alpha: 0.72,
        duration: 2200 + cfg.phase,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }

    this.cameras.main.setAlpha(1);
  }
}

class BlackjackHallParticlesScene extends Phaser.Scene {
  constructor() {
    super({ key: "BlackjackHallParticles" });
  }

  create(): void {
    addDustAndSparkTextures(this);

    const { width, height } = this.scale;
    const modeDustTint = 0xc9a855;
    const dustLifespan = { min: 3200, max: 6800 };
    const dustSpeedY = { min: -26, max: -5 };

    this.add.particles(0, 0, "dust", {
      x: { min: 0, max: Math.max(1, width) },
      y: height + 4,
      frequency: 26,
      quantity: 1,
      lifespan: dustLifespan,
      speedX: { min: -14, max: 14 },
      speedY: dustSpeedY,
      scale: { start: 0.55, end: 0 },
      alpha: { start: 0.38, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
      tint: modeDustTint,
    });

    const floatOrb = this.add.graphics();
    floatOrb.fillStyle(0xa855f7, 0.28);
    floatOrb.fillCircle(0, 0, 32);
    floatOrb.setPosition(width * 0.2, height * 0.35);
    floatOrb.setDepth(10);
    this.tweens.add({
      targets: floatOrb,
      y: height * 0.28,
      duration: 4200,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    this.tweens.add({
      targets: floatOrb,
      alpha: 0.12,
      duration: 2600,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    const warmOrb = this.add.graphics();
    warmOrb.fillStyle(0x2dd4bf, 0.18);
    warmOrb.fillCircle(0, 0, 40);
    warmOrb.setPosition(width * 0.78, height * 0.42);
    warmOrb.setDepth(10);
    this.tweens.add({
      targets: warmOrb,
      x: width * 0.72,
      duration: 5000,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }
}

export function buildBlackjackHallScenes(): [typeof BlackjackHallSilhouetteScene, typeof BlackjackHallParticlesScene] {
  return [BlackjackHallSilhouetteScene, BlackjackHallParticlesScene];
}
