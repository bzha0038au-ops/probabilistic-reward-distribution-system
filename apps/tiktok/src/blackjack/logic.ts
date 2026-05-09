import type { BlackjackSeat, Card, PlayState, Suit } from "../app-types";
import type { BlackjackTableSpec } from "./tables";

export const BLACKJACK_MIN_BET = 5;

const CHIP_GRID = 5;

/**
 * Identity of "you" inside the seat-rotation model. The player is not
 * stored as a `BlackjackSeat` (your hand lives in `yoyoCards` / `rexCards`
 * depending on whether you are dealing this round), but we still address
 * you with this id when computing turn order or dealer rotation.
 */
export const YOU_SEAT_ID = "you" as const;

const SUITS: Suit[] = ["hearts", "spades", "diamonds", "clubs"];

const RANKS: string[] = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

export interface HandAnalysis {
  readonly total: number;
  readonly soft: boolean;
  readonly bust: boolean;
}

/** Values used for totals; ignores `faceDown` (UI concealment does not hide logic). */
export function analyzeHand(cards: readonly Card[]): HandAnalysis {
  let sum = 0;
  let acesAs11 = 0;

  for (const card of cards) {
    const v = rankValue(card.rank);
    if (card.rank === "A") {
      acesAs11 += 1;
    }
    sum += v;
  }

  while (sum > 21 && acesAs11 > 0) {
    sum -= 10;
    acesAs11 -= 1;
  }

  const bust = sum > 21;
  const soft = acesAs11 > 0 && !bust;

  return { total: sum, bust, soft };
}

/** Visible-only scoring for dealer before hole is flipped. */
export function analyzeHandVisible(cards: readonly Card[]): HandAnalysis | null {
  const visible = cards.filter((c) => !c.faceDown);
  if (visible.length === 0) {
    return null;
  }
  return analyzeHand(visible);
}

export function rankValue(rank: string): number {
  if (rank === "A") {
    return 11;
  }
  if (rank === "K" || rank === "Q" || rank === "J") {
    return 10;
  }
  const n = Number.parseInt(rank, 10);
  return Number.isFinite(n) ? n : 0;
}

export function isNaturalBlackjack(cards: readonly Card[]): boolean {
  return cards.length === 2 && analyzeHand(cards).total === 21;
}

/** Dealer hits on 16 and below, stands on all 17s (including soft 17). */
export function dealerMustHit(analysis: HandAnalysis): boolean {
  if (analysis.bust) {
    return false;
  }
  return analysis.total < 17;
}

export function createFreshDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit, faceDown: false });
    }
  }
  return deck;
}

export function shuffleDeckInPlace(deck: Card[]): void {
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = deck[i]!;
    deck[i] = deck[j]!;
    deck[j] = t;
  }
}

const RESHUFFLE_THRESHOLD = 15;

export function ensureDrawableDeck(play: PlayState): Card[] {
  if (play.blackjackDeck.length < RESHUFFLE_THRESHOLD) {
    const deck = createFreshDeck();
    shuffleDeckInPlace(deck);
    Object.assign(play, { blackjackDeck: deck });
  }
  return play.blackjackDeck;
}

export function drawFromDeck(play: PlayState): Card | undefined {
  const deck = ensureDrawableDeck(play);
  return deck.pop();
}

/** Blackjack payoff in chips: profit = ⌊bet × 1.5⌋, returned bankroll increment = bet + profit. */
export function blackjackNaturalPayout(bet: number): number {
  if (bet <= 0) {
    return 0;
  }
  return bet + Math.floor((bet * 3) / 2);
}

export function evenMoneyWinPayout(bet: number): number {
  return bet * 2;
}

/**
 * Simple NPC playing strategy: stand on hard 17 / soft 18+, hit otherwise.
 * Mirrors classic dealer rules — keeps NPC behaviour predictable for the
 * shared shoe so card-counting tells aren't drowned out by random NPC AI.
 */
export function npcShouldHit(hand: HandAnalysis): boolean {
  if (hand.bust) {
    return false;
  }
  if (hand.total < 17) {
    return true;
  }
  if (hand.total === 17 && hand.soft) {
    return true;
  }
  return false;
}

/** NPC bet roll for the current round, snapped to chip grid + table rails. */
export function rollNpcBet(table: BlackjackTableSpec): number {
  const span = Math.max(0, table.maxBet - table.minBet);
  const draw = Math.random() * span + table.minBet;
  const snapped = Math.floor(draw / CHIP_GRID) * CHIP_GRID;
  return Math.max(table.minBet, Math.min(table.maxBet, snapped));
}

/** Stable id for the Nth NPC seat (1-indexed for human readability). */
export function npcSeatId(index: number): string {
  return `npc-${index + 1}`;
}

/** Returns the seats array followed by `null` when no entries exist. */
function seatRosterIds(seats: readonly BlackjackSeat[]): string[] {
  return [YOU_SEAT_ID, ...seats.map((s) => s.id)];
}

/**
 * Rotate the dealer button to the next seat clockwise. Returns the next
 * dealer seat id (`"you"` or an NPC id). For 1v1 alley tables (no seats),
 * dealer rotation is a no-op and `null` is returned.
 */
export function nextDealerSeatId(
  seats: readonly BlackjackSeat[],
  currentDealerId: string | null,
): string | null {
  if (seats.length === 0) {
    return null;
  }
  const order = seatRosterIds(seats);
  if (currentDealerId === null) {
    return order[0] ?? null;
  }
  const idx = order.indexOf(currentDealerId);
  if (idx < 0) {
    return order[0] ?? null;
  }
  return order[(idx + 1) % order.length] ?? null;
}

/**
 * Player turn order for a round, starting clockwise from the seat
 * immediately to the dealer's left and skipping the dealer themselves.
 * Always excludes the round's dealer; always includes every non-dealer
 * seat (`"you"` first if you aren't dealing).
 */
export function playerTurnOrder(
  seats: readonly BlackjackSeat[],
  dealerSeatId: string | null,
): string[] {
  if (seats.length === 0) {
    // 1v1 alley: only the player acts.
    return [YOU_SEAT_ID];
  }
  const order = seatRosterIds(seats);
  const dealerIdx = dealerSeatId !== null ? order.indexOf(dealerSeatId) : -1;
  const start = dealerIdx >= 0 ? (dealerIdx + 1) % order.length : 0;
  const result: string[] = [];
  for (let i = 0; i < order.length; i += 1) {
    const id = order[(start + i) % order.length];
    if (!id || id === dealerSeatId) {
      continue;
    }
    result.push(id);
  }
  return result;
}
