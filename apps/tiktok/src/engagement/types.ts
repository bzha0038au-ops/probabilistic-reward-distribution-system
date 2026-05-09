export type EngagementGame = "scratch" | "slot" | "blackjack";

export type EngagementTone = "near_miss" | "loss" | "win" | "big_win";

/** Stable machine values for H5 / Phaser branching */
export type HubEngagementResultKind = "win" | "lose" | "near_miss" | "push" | "jackpot";

export type EngagementDrop =
  | { kind: "free_slot_spin"; quantity: number }
  | { kind: "blackjack_double_token"; quantity: number }
  | { kind: "high_multiplier_ticket"; quantity: number };

export interface HubEngagementResult {
  result: HubEngagementResultKind;
  reward: number;
  multiplier?: number;
  isJackpot?: boolean;
  drop?: EngagementDrop;
  npcLine?: string;
}

export interface HubEngagementInventory {
  freeSlotSpins: number;
  blackjackDoubleTokens: number;
  highMultiplierTickets: number;
}

/** Persisted + runtime engagement slice on `AppState` */
export interface HubEngagementState extends HubEngagementInventory {
  /** Last resolver output for UI / FX one-shot consumers */
  lastOutcome: HubEngagementResult | null;
}

export interface ResolveEngagementParams {
  game: EngagementGame;
  /** Payout for this action before engagement jackpot layer */
  baseReward: number;
  tone: EngagementTone;
  /** Outcome before jackpot may upgrade to `jackpot` */
  result: HubEngagementResultKind;
  /** When true, append standard cross-game drop for this game */
  grantDrop: boolean;
  rng?: () => number;
  /** Optional: include active blackjack table payout multiplier in the payload */
  blackjackPayoutMultiplier?: number;
}
