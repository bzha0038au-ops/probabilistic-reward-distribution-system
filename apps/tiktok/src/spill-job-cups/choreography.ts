import type { CupId, ScamIntensity, SwapStep } from "../app-types";

export const PEEK_DURATION_MS = 400;
export const SETTLE_DURATION_MS = 400;
const SWAP_DURATION_MS = 320;
const MIN_SWAP_GAP_MS = 80;

const SWAP_COUNT_BY_INTENSITY: Record<ScamIntensity, number> = {
  honest: 5,
  slight: 6,
  aggressive: 7,
  impossible: 8,
};

interface BuildSwapScriptArgs {
  runSeed: number;
  intensity: ScamIntensity;
  durationMs: number;
  reservedRanges: { open: number; close: number }[];
}

export interface SwapScriptResult {
  swapScript: SwapStep[];
  peekSlot: CupId;
}

function nextSeed(seed: number): number {
  return (seed * 1664525 + 1013904223) >>> 0;
}

function pickPair(seed: number, lastSlot: CupId | null): { slotA: CupId; slotB: CupId; nextSeed: number } {
  let s = seed;
  let slotA: CupId;
  let slotB: CupId;
  do {
    s = nextSeed(s);
    slotA = (s % 3) as CupId;
    s = nextSeed(s);
    slotB = (s % 3) as CupId;
  } while (slotA === slotB || (lastSlot !== null && slotA !== lastSlot && slotB !== lastSlot));
  return { slotA, slotB, nextSeed: s };
}

function overlapsReserved(
  atMs: number,
  durationMs: number,
  reserved: { open: number; close: number }[],
): boolean {
  const start = atMs;
  const end = atMs + durationMs;
  return reserved.some((range) => end >= range.open - 50 && start <= range.close + 50);
}

export function buildSwapScript(args: BuildSwapScriptArgs): SwapScriptResult {
  const swapCount = SWAP_COUNT_BY_INTENSITY[args.intensity];
  const minTime = PEEK_DURATION_MS;
  const maxTime = args.durationMs - SETTLE_DURATION_MS - SWAP_DURATION_MS;
  const span = Math.max(0, maxTime - minTime);
  const baseGap = swapCount > 0 ? span / swapCount : 0;

  let seed = args.runSeed >>> 0;
  const swapScript: SwapStep[] = [];
  let lastSlot: CupId | null = null;
  let lastEnd = minTime - MIN_SWAP_GAP_MS;

  for (let i = 0; i < swapCount; i += 1) {
    seed = nextSeed(seed);
    const jitter = (seed % 80) - 40;
    let atMs = Math.round(minTime + i * baseGap + jitter);

    if (atMs < lastEnd + MIN_SWAP_GAP_MS) {
      atMs = lastEnd + MIN_SWAP_GAP_MS;
    }

    let attempts = 0;
    while (overlapsReserved(atMs, SWAP_DURATION_MS, args.reservedRanges) && attempts < 12) {
      atMs += 80;
      attempts += 1;
    }

    if (overlapsReserved(atMs, SWAP_DURATION_MS, args.reservedRanges)) {
      continue;
    }

    if (atMs + SWAP_DURATION_MS > maxTime + SWAP_DURATION_MS) {
      break;
    }

    const pick = pickPair(seed, lastSlot);
    seed = pick.nextSeed;

    swapScript.push({
      atMs,
      durationMs: SWAP_DURATION_MS,
      slotA: pick.slotA,
      slotB: pick.slotB,
    });

    lastSlot = pick.slotB;
    lastEnd = atMs + SWAP_DURATION_MS;
  }

  seed = nextSeed(seed);
  const peekSlot = (seed % 3) as CupId;

  return { swapScript, peekSlot };
}
