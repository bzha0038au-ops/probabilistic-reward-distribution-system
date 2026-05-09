import Phaser from "phaser";
import type { AppState, SlotMachineState } from "../app-types";
import { buildBlackjackHallScenes } from "./blackjack-hall-scenes";
import { registerPhaserFeedback, type PhaserFeedbackKind } from "./feedback-bridge";
import { clampPhaserBootSize } from "./phaser-boot-helpers";
import { isUiSoundMuted } from "../audio/ui-sounds";

let gameRef: Phaser.Game | null = null;

export function destroyMinisPhaser(): void {
  registerPhaserFeedback(null);
  if (gameRef) {
    gameRef.destroy(true);
    gameRef = null;
  }
}

function playScratchTone(game: Phaser.Game, heavy: boolean): void {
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

  if (ctx.state === "suspended") {
    void ctx.resume();
  }

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = heavy ? 520 : 720;
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, t);
  osc.connect(gain);
  gain.connect(ctx.destination);
  const peak = heavy ? 0.11 : 0.065;
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + (heavy ? 0.13 : 0.085));
  osc.start(t);
  osc.stop(t + 0.15);
}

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

  const mist = scene.add.graphics();
  mist.fillStyle(0xffffff, 1);
  mist.fillCircle(24, 38, 14);
  mist.fillCircle(34, 28, 16);
  mist.fillCircle(44, 38, 13);
  mist.fillCircle(32, 44, 15);
  mist.generateTexture("mist", 64, 64);
  mist.destroy();
}

function addIntroAmbience(scene: Phaser.Scene, width: number, height: number): void {
  const titleGlow = scene.add
    .ellipse(width * 0.5, height * 0.2, width * 0.52, height * 0.16, 0xffe08a, 0.09)
    .setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({
    targets: titleGlow,
    alpha: 0.16,
    scaleX: 1.04,
    scaleY: 1.1,
    duration: 2800,
    yoyo: true,
    repeat: -1,
    ease: "Sine.easeInOut",
  });

  const leftLampGlow = scene.add
    .ellipse(width * 0.08, height * 0.13, width * 0.22, height * 0.15, 0xffbf63, 0.1)
    .setBlendMode(Phaser.BlendModes.ADD);
  const rightLampGlow = scene.add
    .ellipse(width * 0.92, height * 0.14, width * 0.24, height * 0.16, 0xffc17a, 0.1)
    .setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({
    targets: [leftLampGlow, rightLampGlow],
    alpha: 0.16,
    duration: 2300,
    yoyo: true,
    repeat: -1,
    ease: "Sine.easeInOut",
  });

  const neonPanel = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
  neonPanel.fillStyle(0xff69bc, 0.045);
  neonPanel.fillRoundedRect(width * 0.68, height * 0.19, width * 0.17, height * 0.11, 18);
  neonPanel.lineStyle(2, 0xff8fd8, 0.14);
  neonPanel.strokeRoundedRect(width * 0.69, height * 0.195, width * 0.15, height * 0.1, 18);
  scene.tweens.add({
    targets: neonPanel,
    alpha: 0.5,
    duration: 1800,
    yoyo: true,
    repeat: -1,
    ease: "Sine.easeInOut",
  });

  const windowGlow = scene.add
    .rectangle(width * 0.06, height * 0.32, width * 0.11, height * 0.34, 0x5e78ff, 0.04)
    .setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({
    targets: windowGlow,
    alpha: 0.08,
    duration: 3200,
    yoyo: true,
    repeat: -1,
    ease: "Sine.easeInOut",
  });

  scene.add.particles(0, 0, "mist", {
    x: { min: width * 0.03, max: width * 0.17 },
    y: { min: height * 0.68, max: height * 0.9 },
    frequency: 1180,
    quantity: 1,
    lifespan: { min: 3800, max: 6200 },
    speedX: { min: -6, max: 12 },
    speedY: { min: -30, max: -12 },
    scale: { start: 0.42, end: 1.38 },
    alpha: { start: 0.09, end: 0 },
    angle: { min: 250, max: 290 },
    rotate: { min: 0, max: 360 },
    tint: 0xe5d1c9,
  });

  scene.add.particles(0, 0, "mist", {
    x: { min: width * 0.76, max: width * 0.94 },
    y: { min: height * 0.72, max: height * 0.92 },
    frequency: 1440,
    quantity: 1,
    lifespan: { min: 3400, max: 5600 },
    speedX: { min: -14, max: 4 },
    speedY: { min: -28, max: -10 },
    scale: { start: 0.36, end: 1.18 },
    alpha: { start: 0.07, end: 0 },
    angle: { min: 248, max: 290 },
    rotate: { min: 0, max: 360 },
    tint: 0xd8cfbf,
  });

  scene.add.particles(0, 0, "spark", {
    x: { min: width * 0.28, max: width * 0.78 },
    y: { min: height * 0.08, max: height * 0.24 },
    frequency: 920,
    quantity: 1,
    lifespan: { min: 420, max: 980 },
    speed: { min: 8, max: 36 },
    angle: { min: 230, max: 320 },
    scale: { start: 0.32, end: 0 },
    alpha: { start: 0.42, end: 0 },
    blendMode: Phaser.BlendModes.ADD,
    tint: [0xfff0a4, 0xffb36d, 0xff89bf],
  });
}

function buildAmbienceScene(mode: "intro" | "ticket") {
  return class MinisAmbienceScene extends Phaser.Scene {
    private feedbackBurst!: Phaser.GameObjects.Particles.ParticleEmitter;

    constructor() {
      super({ key: "MinisAmbience" });
    }

    create(): void {
      addDustAndSparkTextures(this);

      const { width, height } = this.scale;

      const dustFrequency = mode === "intro" ? 38 : 55;
      const dustAlphaStart = mode === "intro" ? 0.5 : 0.42;
      const dustTint = mode === "intro" ? 0xffb8dc : 0xffd78a;

      this.add.particles(0, 0, "dust", {
        x: { min: 0, max: Math.max(1, width) },
        y: height + 4,
        frequency: dustFrequency,
        quantity: 1,
        lifespan: { min: 2400, max: 5200 },
        speedX: { min: -14, max: 14 },
        speedY: { min: -32, max: -6 },
        scale: { start: 0.55, end: 0 },
        alpha: { start: dustAlphaStart, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
        tint: dustTint,
      });

      this.feedbackBurst = this.add.particles(0, 0, "spark", {
        lifespan: { min: 280, max: 640 },
        speed: { min: 40, max: 180 },
        angle: { min: 0, max: 360 },
        scale: { start: 1, end: 0 },
        alpha: { start: 0.9, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
        emitting: false,
        tint: 0xfff0ff,
      });

      const floatOrb = this.add.graphics();
      floatOrb.fillStyle(mode === "intro" ? 0xff7aa8 : 0xffc14a, 0.35);
      floatOrb.fillCircle(0, 0, 28);
      floatOrb.setPosition(width * 0.2, height * 0.35);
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
      warmOrb.fillStyle(mode === "intro" ? 0x68e9ff : 0xff9ec4, 0.22);
      warmOrb.fillCircle(0, 0, 36);
      warmOrb.setPosition(width * 0.78, height * 0.42);
      this.tweens.add({
        targets: warmOrb,
        x: width * 0.72,
        duration: 5000,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

      if (mode === "intro") {
        addIntroAmbience(this, width, height);
      }

      registerPhaserFeedback((kind) => {
        this.emitScratchFeedback(kind);
      });
    }

    private emitScratchFeedback(kind: PhaserFeedbackKind): void {
      if (!this.sys.settings.active) {
        return;
      }

      const { width, height } = this.scale;
      const x = Phaser.Math.Between(Math.floor(width * 0.12), Math.floor(width * 0.88));
      const y = Phaser.Math.Between(Math.floor(height * 0.08), Math.floor(height * 0.62));
      const count = kind === "reveal" ? 52 : 22;
      this.feedbackBurst.explode(count, x, y);
      playScratchTone(this.game, kind === "reveal");
    }
  };
}

function buildGatchaAmbienceScene(slot: SlotMachineState) {
  return class GatchaAmbienceScene extends Phaser.Scene {
    constructor() {
      super({ key: "GatchaAmbience" });
    }

    create(): void {
      addDustAndSparkTextures(this);

      const { width, height } = this.scale;
      const railsHot =
        slot.reelsSpinning ||
        slot.phase === "spin_pending" ||
        slot.phase === "spinning" ||
        slot.phase === "reel_stopping";

      const baseFreq = railsHot ? 22 : 44;

      this.add.particles(0, 0, "dust", {
        x: { min: 0, max: Math.max(1, width) },
        y: height + 6,
        frequency: baseFreq,
        quantity: 1,
        lifespan: { min: 2000, max: 4600 },
        speedX: { min: -22, max: 22 },
        speedY: { min: -48, max: -10 },
        scale: { start: 0.62, end: 0 },
        alpha: { start: railsHot ? 0.62 : 0.45, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
        tint: railsHot ? 0xff62d0 : 0x56ffe8,
      });

      this.add.particles(0, 0, "dust", {
        x: { min: -40, max: width + 40 },
        y: height * 0.42,
        frequency: railsHot ? 16 : 0,
        quantity: 1,
        lifespan: { min: 320, max: 620 },
        speedX: { min: 200, max: 380 },
        speedY: { min: -26, max: 26 },
        scale: { start: 0.45, end: 0 },
        alpha: { start: 0.65, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
        tint: 0xffe8a8,
        emitting: railsHot,
      });

      const neonOrb = this.add.graphics();
      neonOrb.fillStyle(0xff1a8c, 0.3);
      neonOrb.fillCircle(0, 0, 32);
      neonOrb.setPosition(width * 0.22, height * 0.32);
      this.tweens.add({
        targets: neonOrb,
        y: height * 0.26,
        duration: 3600,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

      const cyanOrb = this.add.graphics();
      cyanOrb.fillStyle(0x00ffe8, 0.22);
      cyanOrb.fillCircle(0, 0, 40);
      cyanOrb.setPosition(width * 0.76, height * 0.38);
      this.tweens.add({
        targets: cyanOrb,
        x: width * 0.7,
        duration: 4400,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

      const burst = this.add.particles(0, 0, "spark", {
        lifespan: { min: 260, max: 580 },
        speed: { min: 60, max: 220 },
        angle: { min: 0, max: 360 },
        scale: { start: 1.05, end: 0 },
        alpha: { start: 0.92, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
        emitting: false,
        tint: 0xfff6b0,
      });

      const cx = width * 0.5;
      const cy = height * 0.36;

      if (slot.phase === "result" && slot.lockedTier === "jackpot") {
        burst.explode(96, cx, cy);
      } else if (slot.phase === "result" && slot.lockedTier === "big") {
        burst.explode(52, cx, cy);
      }
    }
  };
}

function buildProfileAmbienceScene() {
  return class ProfileAmbienceScene extends Phaser.Scene {
    constructor() {
      super({ key: "ProfileAmbience" });
    }

    create(): void {
      addDustAndSparkTextures(this);

      const { width, height } = this.scale;

      this.add.particles(0, 0, "dust", {
        x: { min: 0, max: Math.max(1, width) },
        y: height + 4,
        frequency: 46,
        quantity: 1,
        lifespan: { min: 2600, max: 5400 },
        speedX: { min: -12, max: 12 },
        speedY: { min: -28, max: -7 },
        scale: { start: 0.52, end: 0 },
        alpha: { start: 0.44, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
        tint: 0xd4b4ff,
      });

      const roseOrb = this.add.graphics();
      roseOrb.fillStyle(0xff7aa8, 0.2);
      roseOrb.fillCircle(0, 0, 34);
      roseOrb.setPosition(width * 0.18, height * 0.32);
      this.tweens.add({
        targets: roseOrb,
        y: height * 0.26,
        duration: 4600,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

      const iceOrb = this.add.graphics();
      iceOrb.fillStyle(0x68e9ff, 0.16);
      iceOrb.fillCircle(0, 0, 42);
      iceOrb.setPosition(width * 0.82, height * 0.4);
      this.tweens.add({
        targets: iceOrb,
        x: width * 0.76,
        duration: 5200,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

      const goldMote = this.add.particles(0, 0, "spark", {
        x: { min: 0, max: Math.max(1, width) },
        y: { min: 8, max: Math.max(9, Math.floor(height * 0.48)) },
        frequency: 2800,
        quantity: 1,
        lifespan: { min: 720, max: 1600 },
        speed: { min: 8, max: 34 },
        angle: { min: 248, max: 292 },
        scale: { start: 0.45, end: 0 },
        alpha: { start: 0.38, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
        tint: 0xffe8a8,
      });
    }
  };
}

function buildAchievementAmbienceScene() {
  return class AchievementAmbienceScene extends Phaser.Scene {
    constructor() {
      super({ key: "AchievementAmbience" });
    }

    create(): void {
      addDustAndSparkTextures(this);

      const { width, height } = this.scale;

      this.add.particles(0, 0, "dust", {
        x: { min: 0, max: Math.max(1, width) },
        y: -6,
        frequency: 36,
        quantity: 1,
        lifespan: { min: 3200, max: 7000 },
        speedX: { min: -10, max: 10 },
        speedY: { min: 18, max: 52 },
        scale: { start: 0.48, end: 0 },
        alpha: { start: 0.38, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
        tint: 0xffd78a,
      });

      this.add.particles(0, 0, "spark", {
        x: { min: 0, max: Math.max(1, width) },
        y: { min: height * 0.08, max: height * 0.72 },
        frequency: 190,
        quantity: 1,
        lifespan: { min: 400, max: 1100 },
        speed: { min: 20, max: 90 },
        angle: { min: 0, max: 360 },
        scale: { start: 0.85, end: 0 },
        alpha: { start: 0.65, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
        tint: 0xfff6c8,
      });

      const trophyGlow = this.add.graphics();
      trophyGlow.fillStyle(0xffc14a, 0.14);
      trophyGlow.fillCircle(0, 0, 56);
      trophyGlow.setPosition(width * 0.5, height * 0.28);
      this.tweens.add({
        targets: trophyGlow,
        scale: 1.08,
        duration: 2800,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
      this.tweens.add({
        targets: trophyGlow,
        alpha: 0.08,
        duration: 2100,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

      const ribbon = this.add.graphics();
      ribbon.lineStyle(2, 0xff62b0, 0.28);
      ribbon.beginPath();
      ribbon.moveTo(width * 0.08, height * 0.12);
      ribbon.lineTo(width * 0.92, height * 0.1);
      ribbon.strokePath();
      this.tweens.add({
        targets: ribbon,
        y: 6,
        duration: 4000,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
  };
}

export function syncMinisPhaserAmbience(appRoot: HTMLElement, state: AppState): void {
  const introHost = appRoot.querySelector<HTMLElement>('[data-phaser-host="intro"]');
  const ticketHost = appRoot.querySelector<HTMLElement>('[data-phaser-host="ticket"]');
  const blackjackHallHost = appRoot.querySelector<HTMLElement>('[data-phaser-host="blackjack-hall"]');
  const gatchaHost = appRoot.querySelector<HTMLElement>('[data-phaser-host="gatcha"]');
  const profileHost = appRoot.querySelector<HTMLElement>('[data-phaser-host="profile"]');
  const achievementHost = appRoot.querySelector<HTMLElement>('[data-phaser-host="achievement"]');

  const introWanted =
    state.activeTab === "play" && state.play.stage === "intro" && introHost !== null;
  const ticketWanted =
    state.activeTab === "play" &&
    (state.play.stage === "ticket" ||
      state.play.stage === "decision" ||
      state.play.stage === "ticket-final") &&
    ticketHost !== null;
  const blackjackHallWanted =
    state.activeTab === "play" &&
    state.play.stage === "blackjack" &&
    state.play.blackjackVenuePhase !== "seated" &&
    blackjackHallHost !== null;
  const gatchaWanted = state.activeTab === "gatcha" && gatchaHost !== null;
  const profileWanted = state.activeTab === "profile" && profileHost !== null;
  const achievementWanted = state.activeTab === "achievement" && achievementHost !== null;

  if (
    !introWanted &&
    !ticketWanted &&
    !blackjackHallWanted &&
    !gatchaWanted &&
    !profileWanted &&
    !achievementWanted
  ) {
    return;
  }

  const host = introWanted
    ? introHost!
    : ticketWanted
      ? ticketHost!
      : blackjackHallWanted
        ? blackjackHallHost!
        : gatchaWanted
          ? gatchaHost!
          : profileWanted
            ? profileHost!
            : achievementHost!;

  const scene =
    state.activeTab === "gatcha"
      ? buildGatchaAmbienceScene(state.gatchaSlot)
      : state.activeTab === "profile"
        ? buildProfileAmbienceScene()
        : state.activeTab === "achievement"
          ? buildAchievementAmbienceScene()
          : blackjackHallWanted
            ? buildBlackjackHallScenes()
            : buildAmbienceScene(introWanted ? "intro" : "ticket");

  const { w, h } = clampPhaserBootSize(
    host.clientWidth || appRoot.clientWidth,
    host.clientHeight || appRoot.clientHeight,
    320,
    480,
  );

  gameRef = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: host,
    width: w,
    height: h,
    transparent: true,
    banner: false,
    audio: {
      disableWebAudio: false,
    },
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene,
  });
}
