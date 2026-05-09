import { getTiktokScratchSkuPrice } from "@reward/shared-types/tiktok";

import type { AppLocale, ScratchLotteryOutcome, ScratchLotterySku } from "./app-types";
import { tr, type MessageKey } from "./i18n";

export type ScratchLotterySymbolKind =
  | "seven"
  | "star"
  | "diamond"
  | "heart"
  | "club"
  | "coin";

export interface ScratchLotteryPanelSymbol {
  kind: ScratchLotterySymbolKind;
  glyph: string;
}

const SCRATCH_PANEL_SYMBOLS: ReadonlyArray<ScratchLotteryPanelSymbol> = [
  { kind: "seven", glyph: "7" },
  { kind: "star", glyph: "★" },
  { kind: "diamond", glyph: "◆" },
  { kind: "heart", glyph: "♥" },
  { kind: "club", glyph: "♣" },
  { kind: "coin", glyph: "$" },
];

export const SCRATCH_PANEL_COUNT = 6;

const SKU_PRICES: Record<ScratchLotterySku, number> = {
  cheap: getTiktokScratchSkuPrice("cheap"),
  normal: getTiktokScratchSkuPrice("normal"),
  risky: getTiktokScratchSkuPrice("risky"),
};

const SKU_LABEL_KEYS: Record<ScratchLotterySku, MessageKey> = {
  cheap: "scratchSkuCheapLabel",
  normal: "scratchSkuNormalLabel",
  risky: "scratchSkuRiskyLabel",
};

const SKU_TAG_KEYS: Record<ScratchLotterySku, MessageKey> = {
  cheap: "scratchSkuCheapTag",
  normal: "scratchSkuNormalTag",
  risky: "scratchSkuRiskyTag",
};

export function getScratchSkuCatalog(locale: AppLocale): ReadonlyArray<{
  sku: ScratchLotterySku;
  price: number;
  label: string;
  tagline: string;
}> {
  return (["cheap", "normal", "risky"] as const).map((sku) => ({
    sku,
    price: SKU_PRICES[sku],
    label: tr(locale, SKU_LABEL_KEYS[sku]),
    tagline: tr(locale, SKU_TAG_KEYS[sku]),
  }));
}

export function getScratchSkuPrice(sku: ScratchLotterySku): number {
  return SKU_PRICES[sku];
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function intBetween(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/**
 * Deterministic from cardId — mimics a server-locked outcome until API exists.
 */
export function rollLockedScratchOutcome(
  sku: ScratchLotterySku,
  cardId: string,
  luckNudge?: number,
): ScratchLotteryOutcome {
  const rng = mulberry32(hashString(`${sku}:${cardId}`));
  let r = rng();
  if (typeof luckNudge === "number" && luckNudge !== 0) {
    r = Math.min(0.999_999, Math.max(0, r - luckNudge));
  }

  if (sku === "cheap") {
    if (r < 0.46) {
      return { kind: "lose", payoutCoins: 0, labelMessageKey: "scratchLabelEmptyLine" };
    }
    if (r < 0.86) {
      return { kind: "win", payoutCoins: intBetween(rng, 6, 24), labelMessageKey: "scratchLabelSmallHit" };
    }
    return { kind: "bonus", payoutCoins: intBetween(rng, 18, 36), labelMessageKey: "scratchLabelBarBonus" };
  }

  if (sku === "normal") {
    if (r < 0.36) {
      return { kind: "lose", payoutCoins: 0, labelMessageKey: "scratchLabelNothingBack" };
    }
    if (r < 0.82) {
      return { kind: "win", payoutCoins: intBetween(rng, 18, 62), labelMessageKey: "scratchLabelMidWin" };
    }
    return { kind: "bonus", payoutCoins: intBetween(rng, 55, 95), labelMessageKey: "scratchLabelNeonRun" };
  }

  /* risky */
  if (r < 0.42) {
    return { kind: "lose", payoutCoins: 0, labelMessageKey: "scratchLabelBurned" };
  }
  if (r < 0.78) {
    return { kind: "win", payoutCoins: intBetween(rng, 48, 140), labelMessageKey: "scratchLabelBigStrike" };
  }
  return { kind: "bonus", payoutCoins: intBetween(rng, 120, 220), labelMessageKey: "scratchLabelLastCallJackpot" };
}

function pickSymbolExcluding(
  rng: () => number,
  excluded: ReadonlySet<ScratchLotterySymbolKind>,
): ScratchLotteryPanelSymbol {
  const pool = SCRATCH_PANEL_SYMBOLS.filter((symbol) => !excluded.has(symbol.kind));
  const choices = pool.length > 0 ? pool : SCRATCH_PANEL_SYMBOLS;
  return choices[Math.floor(rng() * choices.length)];
}

/**
 * Deterministic from `cardId` — generates the visible scratch-ticket pattern
 * shown beneath the foil. Winning tickets always contain three of the same
 * symbol (a real "match three" line); losing tickets are guaranteed to never
 * contain three-of-a-kind so the visual matches the outcome.
 */
export function getScratchLotteryPattern(
  outcome: ScratchLotteryOutcome,
  cardId: string,
  panelCount: number = SCRATCH_PANEL_COUNT,
): ScratchLotteryPanelSymbol[] {
  if (panelCount <= 0) {
    return [];
  }

  const rng = mulberry32(hashString(`pattern:${cardId}:${outcome.kind}`));

  if (outcome.kind === "lose") {
    const result: ScratchLotteryPanelSymbol[] = [];
    let safety = panelCount * 8;
    while (result.length < panelCount && safety > 0) {
      safety -= 1;
      const candidate = SCRATCH_PANEL_SYMBOLS[Math.floor(rng() * SCRATCH_PANEL_SYMBOLS.length)];
      const lastTwo = result.slice(-2);
      if (
        lastTwo.length === 2 &&
        lastTwo[0].kind === candidate.kind &&
        lastTwo[1].kind === candidate.kind
      ) {
        continue;
      }
      const occurrences = result.filter((sym) => sym.kind === candidate.kind).length;
      if (occurrences >= 2) {
        const excluded = new Set<ScratchLotterySymbolKind>(
          result
            .filter(
              (sym, _idx, arr) => arr.filter((s) => s.kind === sym.kind).length >= 2,
            )
            .map((sym) => sym.kind),
        );
        result.push(pickSymbolExcluding(rng, excluded));
        continue;
      }
      result.push(candidate);
    }
    return result;
  }

  const winningSymbol = SCRATCH_PANEL_SYMBOLS[Math.floor(rng() * SCRATCH_PANEL_SYMBOLS.length)];
  const winningCount = Math.min(panelCount, Math.max(3, Math.floor(panelCount / 2)));
  const slots: (ScratchLotteryPanelSymbol | null)[] = new Array(panelCount).fill(null);
  const placed: number[] = [];
  while (placed.length < winningCount) {
    const idx = Math.floor(rng() * panelCount);
    if (slots[idx] === null) {
      slots[idx] = winningSymbol;
      placed.push(idx);
    }
  }
  const fillerCounts = new Map<ScratchLotterySymbolKind, number>();
  for (let i = 0; i < panelCount; i += 1) {
    if (slots[i] !== null) {
      continue;
    }
    const excluded = new Set<ScratchLotterySymbolKind>([winningSymbol.kind]);
    for (const [kind, count] of fillerCounts) {
      if (count >= 2) {
        excluded.add(kind);
      }
    }
    const filler = pickSymbolExcluding(rng, excluded);
    slots[i] = filler;
    fillerCounts.set(filler.kind, (fillerCounts.get(filler.kind) ?? 0) + 1);
  }
  return slots as ScratchLotteryPanelSymbol[];
}
