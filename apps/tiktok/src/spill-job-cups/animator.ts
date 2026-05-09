import { gsap } from "gsap";

import type { CupId, NpcMood, SkillId, SwapStep } from "../app-types";

export interface CupStageElements {
  cups: HTMLElement[];
  tokens: HTMLElement[];
  vfx: HTMLElement;
  bottle: HTMLElement;
  trail: SVGPathElement;
  trailContainer: SVGSVGElement;
  overlay: HTMLElement;
}

const SLOT_FRACTIONS: Record<CupId, number> = {
  0: 0.15,
  1: 0.5,
  2: 0.85,
};

function setSlot(cup: HTMLElement, slot: CupId): void {
  cup.dataset.slot = String(slot);
}

function readSlot(cup: HTMLElement): CupId {
  const raw = Number(cup.dataset.slot ?? "0");
  return ((raw % 3 + 3) % 3) as CupId;
}

function findCupAtSlot(cups: HTMLElement[], slot: CupId): HTMLElement | null {
  return cups.find((cup) => readSlot(cup) === slot) ?? null;
}

function slotXFraction(slot: CupId): number {
  return SLOT_FRACTIONS[slot];
}

function placeCupsAtRest(cups: HTMLElement[]): void {
  cups.forEach((cup) => {
    const slot = readSlot(cup);
    gsap.set(cup, {
      xPercent: -50,
      left: `${slotXFraction(slot) * 100}%`,
      yPercent: 0,
      rotate: 0,
      zIndex: 1,
    });
  });
}

export function resetCupStage(cups: HTMLElement[]): void {
  cups.forEach((cup, index) => {
    cup.dataset.slot = String(index);
  });
  placeCupsAtRest(cups);
}

export function buildShuffleTimeline(
  swapScript: SwapStep[],
  peekSlot: CupId,
  cups: HTMLElement[],
  tokens: HTMLElement[],
): gsap.core.Timeline {
  const timeline = gsap.timeline({ paused: true });

  timeline.set(cups, { yPercent: 0, rotate: 0 });
  timeline.set(tokens, { opacity: 0, scale: 0.8 });

  const peekCup = findCupAtSlot(cups, peekSlot);
  const peekToken = tokens[peekSlot];
  if (peekCup && peekToken) {
    timeline.to(peekCup, { yPercent: -22, rotate: -4, duration: 0.16, ease: "power2.out" }, 0.05);
    timeline.to(peekToken, { opacity: 1, scale: 1, duration: 0.12, ease: "power2.out" }, 0.08);
    timeline.to(peekToken, { opacity: 0, scale: 0.85, duration: 0.16, ease: "power1.in" }, 0.24);
    timeline.to(peekCup, { yPercent: 0, rotate: 0, duration: 0.14, ease: "power2.in" }, 0.28);
  }

  for (const step of swapScript) {
    const time = step.atMs / 1000;
    const duration = step.durationMs / 1000;

    timeline.add(() => {
      const cupA = findCupAtSlot(cups, step.slotA);
      const cupB = findCupAtSlot(cups, step.slotB);
      if (!cupA || !cupB) {
        return;
      }

      gsap.set(cupA, { zIndex: 5 });
      gsap.set(cupB, { zIndex: 2 });

      const targetA = `${slotXFraction(step.slotB) * 100}%`;
      const targetB = `${slotXFraction(step.slotA) * 100}%`;

      gsap.to(cupA, {
        left: targetA,
        yPercent: -28,
        rotate: 6,
        duration: duration * 0.5,
        ease: "power2.out",
        onComplete: () => {
          gsap.to(cupA, {
            yPercent: 0,
            rotate: 0,
            duration: duration * 0.5,
            ease: "power2.in",
          });
        },
      });

      gsap.to(cupB, {
        left: targetB,
        yPercent: 4,
        rotate: -3,
        duration: duration * 0.6,
        ease: "power2.inOut",
        onComplete: () => {
          gsap.to(cupB, {
            yPercent: 0,
            rotate: 0,
            duration: duration * 0.4,
            ease: "power1.out",
          });
        },
      });

      setSlot(cupA, step.slotB);
      setSlot(cupB, step.slotA);
    }, time);
  }

  return timeline;
}

export function playSkillCue(
  skillId: SkillId,
  cups: HTMLElement[],
  tokens: HTMLElement[],
  vfx: HTMLElement,
  tokenCupId: CupId,
): gsap.core.Timeline {
  const timeline = gsap.timeline();

  if (skillId === "shadow-swap") {
    timeline.fromTo(
      vfx,
      { opacity: 0, scale: 0.85 },
      {
        opacity: 0.85,
        scale: 1.05,
        duration: 0.12,
        ease: "power2.out",
        backgroundColor: "rgba(255, 90, 200, 0.55)",
      },
    );
    timeline.to(vfx, { opacity: 0, scale: 1.2, duration: 0.18, ease: "power1.in" });
    cups.forEach((cup) => {
      timeline.to(cup, { yPercent: -10, duration: 0.08, ease: "power1.out" }, 0);
      timeline.to(cup, { yPercent: 0, duration: 0.16, ease: "power1.in" }, 0.08);
    });
    const target = findCupAtSlot(cups, tokenCupId);
    const targetToken = tokens[tokenCupId];
    if (target) {
      timeline.to(target, { boxShadow: "0 0 32px rgba(0, 255, 200, 0.8)", duration: 0.16, ease: "power2.out" }, 0.05);
      timeline.to(target, { boxShadow: "0 0 0 rgba(0, 0, 0, 0)", duration: 0.2, ease: "power2.in" }, 0.21);
    }
    if (targetToken) {
      timeline.to(targetToken, { opacity: 0.9, scale: 1.1, duration: 0.12, ease: "power2.out" }, 0.06);
      timeline.to(targetToken, { opacity: 0, scale: 0.8, duration: 0.18, ease: "power2.in" }, 0.18);
    }
  } else if (skillId === "palm-trick") {
    timeline.fromTo(
      vfx,
      { opacity: 0, scaleX: 0, transformOrigin: "0% 50%" },
      {
        opacity: 0.7,
        scaleX: 1,
        duration: 0.18,
        ease: "power2.out",
        backgroundColor: "rgba(255, 200, 120, 0.5)",
      },
    );
    timeline.to(vfx, { opacity: 0, scaleX: 1.1, duration: 0.16, ease: "power1.in" });
    [cups[0], cups[2]].forEach((cup) => {
      if (!cup) {
        return;
      }
      timeline.to(cup, { yPercent: 8, duration: 0.12, ease: "power1.out" }, 0);
      timeline.to(cup, { yPercent: 0, duration: 0.18, ease: "power1.in" }, 0.12);
    });
  }

  return timeline;
}

export function playLastPourCinematic(args: {
  els: CupStageElements;
  fromSlot: CupId;
  toSlot: CupId;
  npcEl: HTMLElement | null;
  onComplete?: () => void;
}): gsap.core.Timeline {
  const { els, fromSlot, toSlot, npcEl, onComplete } = args;
  const timeline = gsap.timeline({ onComplete });

  const toX = slotXFraction(toSlot) * 100;
  const trail = els.trail;
  const trailLength = trail.getTotalLength?.() ?? 320;

  timeline.to(els.overlay, { opacity: 0.62, duration: 0.18, ease: "power1.out" }, 0);
  if (npcEl) {
    timeline.to(npcEl, { scale: 0.95, rotate: -2, duration: 0.18, ease: "power1.out" }, 0);
  }
  els.cups.forEach((cup) => {
    timeline.to(cup, { filter: "brightness(0.55)", duration: 0.18, ease: "power1.out" }, 0);
  });

  timeline.fromTo(
    els.bottle,
    { yPercent: 120, rotate: 14, opacity: 0 },
    { yPercent: 0, rotate: 8, opacity: 1, duration: 0.32, ease: "back.out(1.4)" },
    0.18,
  );

  const endX = toX * 3.2;
  const startX = 160;
  const midX = (startX + endX) / 2;
  const peakY = 30;
  trail.setAttribute("d", `M ${startX} 30 Q ${midX} ${peakY - 30} ${endX} 110`);
  const newLength = trail.getTotalLength?.() ?? trailLength;
  timeline.set(trail, { strokeDasharray: newLength, strokeDashoffset: newLength, opacity: 1 }, 0.5);
  timeline.to(trail, { strokeDashoffset: 0, duration: 0.4, ease: "power2.inOut" }, 0.5);

  const targetCup = findCupAtSlot(els.cups, toSlot);
  if (targetCup) {
    timeline.to(targetCup, { boxShadow: "0 0 36px rgba(0, 255, 200, 0.9)", duration: 0.16, ease: "power2.out" }, 0.86);
    timeline.to(targetCup, { yPercent: -8, duration: 0.12, ease: "power2.out" }, 0.9);
    timeline.to(targetCup, { yPercent: 0, boxShadow: "0 0 0 rgba(0,0,0,0)", duration: 0.2, ease: "power2.in" }, 1.02);
  }

  timeline.to(els.bottle, { yPercent: 130, opacity: 0, duration: 0.22, ease: "power1.in" }, 0.9);
  els.cups.forEach((cup) => {
    timeline.to(cup, { y: 4, duration: 0.08, ease: "power1.out" }, 1.05);
    timeline.to(cup, { y: 0, duration: 0.12, ease: "power1.in" }, 1.13);
  });

  timeline.to(els.overlay, { opacity: 0, duration: 0.28, ease: "power1.in" }, 1.1);
  els.cups.forEach((cup) => {
    timeline.to(cup, { filter: "brightness(1)", duration: 0.28, ease: "power1.in" }, 1.1);
  });
  timeline.to(trail, { opacity: 0, duration: 0.18, ease: "power1.in" }, 1.18);
  if (npcEl) {
    timeline.to(npcEl, { scale: 1, rotate: 0, duration: 0.28, ease: "power1.out" }, 1.1);
  }

  return timeline;
}

export function playReveal(args: {
  tokenSlot: CupId;
  win: boolean;
  cups: HTMLElement[];
  tokens: HTMLElement[];
}): gsap.core.Timeline {
  const timeline = gsap.timeline();
  const { tokenSlot, win, cups, tokens } = args;
  const target = findCupAtSlot(cups, tokenSlot);
  const targetToken = tokens[tokenSlot];
  const others = cups.filter((cup) => cup !== target);

  cups.forEach((cup) => {
    timeline.to(cup, { filter: "brightness(0.85)", duration: 0.12, ease: "power1.out" }, 0);
  });

  if (target) {
    timeline.to(
      target,
      {
        rotateX: -75,
        yPercent: -32,
        filter: "brightness(1.15)",
        transformPerspective: 600,
        duration: 0.4,
        ease: "back.out(1.4)",
      },
      0.12,
    );
  }

  if (targetToken) {
    timeline.fromTo(
      targetToken,
      { opacity: 0, scale: 0.7 },
      {
        opacity: 1,
        scale: win ? 1.2 : 1.5,
        duration: 0.32,
        ease: "power2.out",
        backgroundColor: win ? "rgba(64, 255, 168, 0.95)" : "rgba(255, 90, 80, 0.95)",
        boxShadow: win ? "0 0 32px rgba(64, 255, 168, 0.85)" : "0 0 32px rgba(255, 90, 80, 0.95)",
      },
      0.2,
    );
    if (!win) {
      timeline.to(targetToken, { scale: 1, duration: 0.18, ease: "power1.in" }, 0.52);
    } else {
      timeline.to(targetToken, { scale: 1, duration: 0.24, ease: "power1.inOut", repeat: 1, yoyo: true }, 0.52);
    }
  }

  others.forEach((cup, index) => {
    timeline.to(cup, { rotate: index === 0 ? 6 : -6, duration: 0.18, ease: "power1.out" }, 0.52);
  });

  return timeline;
}

const NPC_MOOD_TO_CSS: Record<NpcMood, string> = {
  idle: "idle",
  staring: "staring",
  nervous: "nervous",
  confident: "confident",
  enraged: "enraged",
  defeated: "defeated",
  cheering: "cheering",
};

export function setNpcMood(node: HTMLElement, mood: NpcMood, species: string): void {
  node.dataset.mood = NPC_MOOD_TO_CSS[mood] ?? "idle";
  node.dataset.species = species;
}
