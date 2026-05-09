import type { SlotSymbolId, SlotTier } from "../app-types";

export const SLOT_MIN_BET = 1;
export const SLOT_MAX_BET = 50;
export const SLOT_BET_STEP = 1;
export const STARTING_SLOT_COINS = 100;

export const SLOT_SYMBOL_ORDER: readonly SlotSymbolId[] = [
  "seven",
  "cherry",
  "star",
  "coin",
  "skull",
] as const;

export const SLOT_SYMBOL_EMOJI: Readonly<Record<SlotSymbolId, string>> = {
  seven: "7️⃣",
  cherry: "🍒",
  star: "⭐",
  coin: "🪙",
  skull: "💀",
};

export function symbolEmoji(id: SlotSymbolId): string {
  return SLOT_SYMBOL_EMOJI[id];
}

export function randomSlotSymbols(): readonly [SlotSymbolId, SlotSymbolId, SlotSymbolId] {
  const pick = (): SlotSymbolId =>
    SLOT_SYMBOL_ORDER[Math.floor(Math.random() * SLOT_SYMBOL_ORDER.length)]!;
  return [pick(), pick(), pick()];
}

export function isSlotNearMiss(symbols: readonly [SlotSymbolId, SlotSymbolId, SlotSymbolId]): boolean {
  if (symbols.some((s) => s === "skull")) {
    return false;
  }
  const [a, b, c] = symbols;
  if (a === b && b === c) {
    return false;
  }
  return a === b || b === c || a === c;
}

/** Center payline evaluation — skull anywhere = lose. */
export function evaluatePayline(symbols: readonly [SlotSymbolId, SlotSymbolId, SlotSymbolId]): SlotTier {
  if (symbols.some((s) => s === "skull")) {
    return "lose";
  }

  const [a, b, c] = symbols;
  if (a === b && b === c) {
    return a === "seven" ? "jackpot" : "big";
  }

  if (a === b || b === c || a === c) {
    return "small";
  }

  return "lose";
}

export function payoutForTier(tier: SlotTier, bet: number): number {
  switch (tier) {
    case "small":
      return bet * 2;
    case "big":
      return bet * 5;
    case "jackpot":
      return bet * 20;
    default:
      return 0;
  }
}

export function clampBet(candidate: number, coins: number): number {
  const cap = Math.min(SLOT_MAX_BET, coins);
  const clamped = Math.min(Math.max(candidate, SLOT_MIN_BET), cap);
  return Math.floor(clamped / SLOT_BET_STEP) * SLOT_BET_STEP;
}

export function defaultInitialBet(): number {
  return Math.min(SLOT_MIN_BET * 5, STARTING_SLOT_COINS);
}

export function tierLabel(tier: SlotTier): string {
  switch (tier) {
    case "jackpot":
      return "JACKPOT";
    case "big":
      return "BIG WIN";
    case "small":
      return "SMALL WIN";
    default:
      return "NO WIN";
  }
}
