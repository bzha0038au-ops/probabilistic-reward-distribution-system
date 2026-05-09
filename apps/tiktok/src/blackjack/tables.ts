import type { BlackjackTableId, PlayState } from "../app-types";

export interface BlackjackTableSpec {
  readonly id: BlackjackTableId;
  /** Short title on lobby card */
  readonly headline: string;
  readonly tagline: string;
  readonly entryFee: number;
  readonly minBuyIn: number;
  readonly maxBuyIn: number;
  readonly minBet: number;
  readonly maxBet: number;
  /**
   * If the player carries a Fate comp (ticket → blackjack), waive `entryFee` once.
   */
  readonly fateCompBypassesCover: boolean;
  /**
   * Number of NPC seats sharing the felt with the player. `0` keeps the
   * classic 1-on-1 vs the invisible house dealer (alley). When non-zero, the
   * dealer button rotates between you and the NPCs each round, you and the
   * NPCs share a single shoe, and NPC bets settle directly against whoever
   * is dealing.
   */
  readonly npcCount: number;
}

export const BLACKJACK_TABLES: Record<BlackjackTableId, BlackjackTableSpec> = {
  alley: {
    id: "alley",
    headline: "Neon Alley",
    tagline: "Low cover. Loud speakers. Faster rounds.",
    entryFee: 0,
    minBuyIn: 15,
    maxBuyIn: 60,
    minBet: 5,
    maxBet: 15,
    fateCompBypassesCover: false,
    npcCount: 0,
  },
  middeck: {
    id: "middeck",
    headline: "Mid Deck",
    tagline: "Cover charge clears the riff-raff. Bigger swings.",
    entryFee: 5,
    minBuyIn: 30,
    maxBuyIn: 120,
    minBet: 10,
    maxBet: 40,
    fateCompBypassesCover: true,
    npcCount: 3,
  },
  penthouse: {
    id: "penthouse",
    headline: "Penthouse Rail",
    tagline: "Velvet ropes. Quiet threats. Serious money.",
    entryFee: 15,
    minBuyIn: 50,
    maxBuyIn: 400,
    minBet: 25,
    maxBet: 120,
    fateCompBypassesCover: true,
    npcCount: 4,
  },
};

export const BLACKJACK_TABLE_ORDER: BlackjackTableId[] = ["alley", "middeck", "penthouse"];

const CHIP_GRID = 5;

export function getBlackjackTable(id: BlackjackTableId): BlackjackTableSpec {
  const spec = BLACKJACK_TABLES[id];
  if (!spec) {
    throw new Error(`Unknown blackjack table ${String(id)}`);
  }

  return spec;
}

/** Snaps to $5 increments, clamped by table rails. */
export function snapBuyInToTable(playableAfterCover: number, table: BlackjackTableSpec, draft: number): number {
  if (playableAfterCover < table.minBuyIn) {
    return table.minBuyIn;
  }

  let value = draft;
  value = Math.max(table.minBuyIn, Math.min(value, table.maxBuyIn, playableAfterCover));
  value = Math.max(table.minBuyIn, Math.floor(value / CHIP_GRID) * CHIP_GRID);
  return Math.min(value, playableAfterCover, table.maxBuyIn);
}

export function clampBetToTable(railBank: number, table: BlackjackTableSpec, staged: number): number {
  if (railBank < table.minBet) {
    return 0;
  }

  const cap = Math.min(railBank, table.maxBet);
  let value = Math.max(table.minBet, Math.min(staged, cap));
  value = Math.floor(value / CHIP_GRID) * CHIP_GRID;
  value = Math.max(table.minBet, Math.min(value, cap));
  return value;
}

export function effectiveCoverCharge(
  purse: Pick<PlayState, "blackjackFatePasses">,
  table: BlackjackTableSpec,
): number {
  if (table.fateCompBypassesCover && purse.blackjackFatePasses > 0 && table.entryFee > 0) {
    return 0;
  }

  return table.entryFee;
}

export function minimumSeatPrice(
  purse: Pick<PlayState, "scratchTotal" | "blackjackFatePasses">,
  table: BlackjackTableSpec,
): number {
  return effectiveCoverCharge(purse, table) + table.minBuyIn;
}

export function canAffordTableSeat(
  purse: Pick<PlayState, "scratchTotal" | "blackjackFatePasses">,
  table: BlackjackTableSpec,
): boolean {
  return purse.scratchTotal >= minimumSeatPrice(purse, table);
}
