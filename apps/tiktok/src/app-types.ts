import type {
  TiktokBlackjackLobbyTable,
  TiktokMarketDeal,
  TiktokScratchLotteryPanelSymbol,
} from "@reward/shared-types/tiktok";

import type {
  Job as OffBooksJob,
  JobRunResultKind,
  OffBooksPsychState,
  OffBooksToolId,
} from "./off-the-books-job";
import type { HubEngagementResult, HubEngagementState } from "./engagement/types";

export type { HubEngagementResult, HubEngagementState };
export type { Job as OffBooksJob, JobRunResultKind, OffBooksPsychState, OffBooksTag, OffBooksToolId } from "./off-the-books-job";

export type AppTab =
  | "play"
  | "story"
  | "privacy-policy"
  | "achievement"
  | "notifications"
  | "profile"
  | "gatcha"
  /** Thin `#/market` route — not in footer nav */
  | "market";
export type AppLocale = "en" | "zh";
export type LegalDocumentTab = "privacy-policy" | "terms-of-service";
export type RuntimeMode = "preview" | "tiktok";
export type LiveDataStatus = "idle" | "loading" | "ready" | "error";
export type LiveSessionKind = "none" | "guest" | "tiktok";
export type PlayStage =
  | "intro"
  | "ticket"
  | "decision"
  | "ticket-final"
  | "bust"
  | "ticket-win"
  | "walk-away"
  | "blackjack"
  | "spill-job"
  | "off-books";

/** Pour mini-game payout row for UI + callers (coins = arbitrary units). */
export interface SpillJobRoundResult {
  result: "perfect" | "good" | "bad";
  multiplier: number;
  finalReward: number;
}

export interface SpillJobRoundMetrics {
  overflow: boolean;
  fillRatio: number;
  accuracyRatio: number;
  durationMs: number;
  rawTelemetry?: unknown;
}

export type SpillJobPhase =
  | "bet"
  | "shuffle"
  | "guess"
  | "result-win"
  | "result-caught"
  | "walk-away"
  | "bust-out";

export type ScamIntensity = "honest" | "slight" | "aggressive" | "impossible";
export type SkillId = "shadow-swap" | "palm-trick" | "last-pour";
export type NpcSpecies = "fox-lady" | "velvet-bunny" | "bull-bruiser" | "porcupine-boss";
export type NpcPersonality = "confident" | "teasing" | "worn" | "calculating";
export type NpcMood =
  | "idle"
  | "staring"
  | "nervous"
  | "confident"
  | "enraged"
  | "defeated"
  | "cheering";
export type CupId = 0 | 1 | 2;

export interface CupState {
  id: CupId;
  revealed: boolean;
}

export interface SkillWindow {
  skillId: SkillId;
  openAtMs: number;
  closeAtMs: number;
}

export interface SwapStep {
  atMs: number;
  durationMs: number;
  slotA: CupId;
  slotB: CupId;
}

export interface ShuffleTimeline {
  startedAt: number;
  durationMs: number;
  skillWindow: SkillWindow[];
  swapScript: SwapStep[];
  peekSlot: CupId;
}

export interface SpillJobNpcState {
  species: NpcSpecies;
  mood: NpcPersonality;
  tolerance: number;
}

export interface SpillJobSkillCue {
  skillId: SkillId;
  firedAt: number;
}

export interface SpillJobSessionState {
  phase: SpillJobPhase;
  nightCash: number;
  bet: number;
  intensity: ScamIntensity;
  cups: CupState[];
  tokenCupId: CupId;
  npcGuessId: CupId | null;
  skillsArmed: SkillId[];
  skillsUsed: SkillId[];
  shuffleTimeline: ShuffleTimeline | null;
  npc: SpillJobNpcState;
  roundIndex: number;
  consecutiveCaught: number;
  heat: number;
  lastResultCopy: string;
  lastPayout: number;
  lastSkillCue: SpillJobSkillCue | null;
  cinematicLockUntil: number | null;
  npcMood: NpcMood;
}

export type BlackjackPhase =
  | "betting"
  | "dealing"
  | "player"
  | "player_turns"
  | "dealer"
  | "result";

export type BlackjackVenuePhase = "lobby" | "entry_check" | "seated";

export type BlackjackTableId = "alley" | "middeck" | "penthouse";

export type BlackjackSeatOutcome = "win" | "lose" | "push" | "bust" | "blackjack";

/**
 * NPC seat at a multi-seat table (middeck / penthouse). The player ("you")
 * is NOT modeled as a seat — your hand stays in `yoyoCards` when playing,
 * and in `rexCards` when you are the round's dealer.
 */
export interface BlackjackSeat {
  /** Stable id within a session, e.g. `"npc-1"`. */
  id: string;
  /** i18n catalog key for the display name. */
  nameKey: string;
  portrait: string;
  /** Cards held this round when this seat is a non-dealer player. */
  cards: Card[];
  /** Bet committed this round; ignored when this seat is dealing. */
  bet: number;
  /** True once seat has stood / busted / been settled this round. */
  done: boolean;
  outcome?: BlackjackSeatOutcome;
  /** Net delta in chips this round (informational; flavour only when it's an NPC). */
  netGain: number;
}

/** Hash sub-segment after `#/play/blackjack/` — lounge vs seated felt. */
export type BlackjackRouteSegment = "hall" | "table";

/** Hash sub-segment after `#/play/ticket/` when `scratchLottery` is active. */
export type ScratchLotteryRouteSegment = "scratch-shop" | "scratch-active-card";
/** Hash sub-segment after `#/play/off-books/`. Settled shares the review page route. */
export type OffBooksRouteSegment = "board" | "review";
export type ScratchOutcome = "bust" | "jackpot";
export type ScratchSlotKind = "cash" | "multiplier" | "bust";
export type Suit = "hearts" | "spades" | "diamonds" | "clubs";

export interface Card {
  rank: string;
  suit: Suit;
  /** When true, render card back only (hole card). */
  faceDown?: boolean;
}

export interface ScratchSlot {
  id: number;
  label: string;
  kind: ScratchSlotKind;
  amount: number;
  revealed: boolean;
}

export type ScratchLotterySku = "cheap" | "normal" | "risky";

export type ScratchLotteryPhase =
  | "shop"
  | "purchase_pending"
  | "card_ready"
  | "scratching"
  | "reveal_pending"
  | "result"
  | "settlement";

export type ScratchLotteryOutcomeKind = "win" | "lose" | "bonus";

export interface ScratchLotteryOutcome {
  kind: ScratchLotteryOutcomeKind;
  payoutCoins: number;
  /** i18n key in `catalog` for the outcome ribbon label */
  labelMessageKey: string;
}

/** Drives blackjack result SFX without parsing localized copy. */
export type BlackjackSfxKind =
  | "push_double_natural"
  | "dealer_natural"
  | "player_natural"
  | "dealer_bust"
  | "player_win"
  | "house_win"
  | "push"
  | "player_bust"
  | "double_bust";

export interface BlackjackRoundResult {
  sfx: BlackjackSfxKind;
  /** `MessageKey` string in the i18n catalog */
  lineKey: string;
  lineVars?: Record<string, string | number>;
  moon?: {
    lineKey: string;
    lineVars?: Record<string, string | number>;
  };
}

export interface ScratchLotteryActiveCard {
  cardId: string;
  sku: ScratchLotterySku;
  panelSymbols: TiktokScratchLotteryPanelSymbol[];
  outcome: ScratchLotteryOutcome | null;
  /** Client-generated idempotency key while `/scratch/settle` is in flight. */
  settleAttemptId: string | null;
}

export interface ScratchLotteryHistoryRow {
  cardId: string;
  sku: ScratchLotterySku;
  kind: ScratchLotteryOutcomeKind;
  payoutCoins: number;
  settledAt: number;
}

/** Street boss loan (single active debt at a time). */
export interface Loan {
  amount: number;
  repayAmount: number;
  isActive: boolean;
}

export interface ScratchLotteryState {
  coins: number;
  phase: ScratchLotteryPhase;
  selectedSku: ScratchLotterySku | null;
  activeCard: ScratchLotteryActiveCard | null;
  /** Last sampled scratch ratio 0–1 (UI progress bar) */
  scratchRatio: number;
  history: ScratchLotteryHistoryRow[];
}

export type OffBooksPhase = "board" | "review" | "settled";

export interface OffBooksBoardState {
  jobs: OffBooksJob[];
  selectedId: string | null;
  tool: OffBooksToolId | null;
}

export interface OffBooksSettlementState {
  result: JobRunResultKind;
  reward: number;
  newBalance: number;
  penaltyCharged: number;
  toolId: OffBooksToolId | null;
}

export interface OffBooksStoredSession {
  phase: OffBooksPhase;
  job: OffBooksJob | null;
  board: OffBooksBoardState | null;
  lastSettlement: OffBooksSettlementState | null;
  psych: OffBooksPsychState;
}

export interface PlayState {
  stage: PlayStage;
  runId: string | null;
  scenario: ScratchOutcome;
  scratchTotal: number;
  /** Outstanding boss debt against `scratchTotal`; null when clear. */
  bossLoan: Loan | null;
  slots: ScratchSlot[];
  /** `#/play/ticket` instant lottery (coins + shop). Null on other stages. */
  scratchLottery: ScratchLotteryState | null;
  /** Rotates `continueLine*` subtitle quotes under CONTINUE */
  continueLineIndex: number;
  rexStake: number;
  rexCards: Card[];
  yoyoCards: Card[];
  rexDrawCard: Card;
  /** Rotates `rexBubble*` when `rexSpeechMessageKey` is null */
  rexBubbleIndex: number;
  /** Optional catalog key; null uses `rexBubble*` rotation */
  rexSpeechMessageKey: string | null;
  /** In-table 21 flow (see `blackjackPhase`). */
  blackjackPhase: BlackjackPhase;
  blackjackDeck: Card[];
  /** Bet amount selected before DEAL (chips not committed until deal). */
  blackjackStagingBet: number;
  blackjackDoubled: boolean;
  /** Hand outcome for the result phase (localized at render). */
  blackjackRoundResult: BlackjackRoundResult | null;

  /** Pre-table flow: lobby list, checkout modal, or seated rail. */
  blackjackSessionId: string | null;
  blackjackLobbyTables: TiktokBlackjackLobbyTable[];
  blackjackVenuePhase: BlackjackVenuePhase;
  blackjackSelectedTableId: BlackjackTableId | null;
  blackjackSeatedTableId: BlackjackTableId | null;
  /** Candidate buy-in while entry modal open. */
  blackjackPendingBuyIn: number;
  /** Chips confined to table session (rail), separate from `scratchTotal` vault while seated. */
  blackjackRailChips: number;
  /** Snapshot of rail before ante for the active hand — used for net deltas + gambles. */
  blackjackRailBeforeHand: number;
  /**
   * Stashed `blackjackLastNetGain` when leaving the result hand (Next round),
   * used to roll high-stakes payout multiplier on the following deal.
   */
  blackjackEngagementPrevNet: number;
  /** Player win credits this hand are multiplied (2×–3×) then reset after the round. */
  blackjackPayoutMultiplier: number;
  blackjackLastNetGain: number;
  blackjackDoubleOfferAvailable: boolean;
  /** Fate-ticket comps that can waive qualifying table cover once. */
  blackjackFatePasses: number;

  /**
   * Roster of NPC seats at the seated table. Empty for `alley` (1v1 vs the
   * invisible house). Length matches `BlackjackTableSpec.npcCount` for
   * `middeck` / `penthouse`. Stable across rounds; `cards`/`bet`/`outcome`
   * are reset between hands.
   */
  blackjackTableSeats: BlackjackSeat[];
  /**
   * Identifies who is dealing the current round.
   *  - `null`     → invisible house (alley). Dealer hand lives in `rexCards`.
   *  - `"you"`    → the player is dealing this round (middeck/penthouse rotation). `rexCards` holds your hand; `yoyoCards` empty.
   *  - `"npc-N"`  → that NPC seat is dealing. `rexCards` mirrors the dealer's hand.
   */
  blackjackDealerSeatId: string | null;
  /**
   * During `player_turns`, the seat currently acting (`"you"` or `"npc-N"`).
   * `null` outside the player-turn phase.
   */
  blackjackActiveSeatId: string | null;

  /** Bar pour: stake size; `finalReward = floor(stake * multiplier)` at settlement. */
  spillJobBaseReward: number;
  /** After a pour, shown until Play Again; null while playing. */
  spillJobLastSettlement: SpillJobRoundResult | null;
  /** True while the backend is settling the current pour. */
  spillJobSettlementPending: boolean;
  /** Reused for exact retry when settle response is uncertain. */
  spillJobSettleAttemptId: string | null;
  /** Last unsettled pour metrics retained until the server confirms or the user discards them. */
  spillJobPendingMetrics: SpillJobRoundMetrics | null;
  /** Local three-cup flow rendered inside the `spill-job` stage. */
  spillJob: SpillJobSessionState | null;

  /** Off-the-books side work: backend board/review/settled UI. */
  offBooksPhase: OffBooksPhase;
  offBooksJob: OffBooksJob | null;
  offBooksBoard: OffBooksBoardState | null;
  offBooksLastSettlement: OffBooksSettlementState | null;
  offBooksPsych: OffBooksPsychState;
  /** Daily Black Market buffs bought between runs; consumed by the matching action. */
  pendingBuffs: PendingBuff[];
}

export type PendingBuffKind = "scratch_double" | "rex_x3" | "lucky_chip";
export type PendingBuffConsumeTarget = "scratch" | "rex" | "any";

export interface PendingBuff {
  id: string;
  kind: PendingBuffKind;
  consumesOn: PendingBuffConsumeTarget;
}

/** One journal row when the player ends a story day. */
export interface StoryDayJournalEntry {
  /** Calendar day that concluded before the next market reroll. */
  endedDay: number;
}

/** Lightweight wake-time nudge in the shell strip (thematic `type` + `messageKey` + navigable `action`). */
export type PlayerNotificationType = "job" | "loan" | "market" | "game" | "spill";

/**
 * Strip tap target: semantic traffic routing (not a raw hash).
 * Persisted JSON may still use legacy `#/…` strings — normalized on load.
 */
export type PlayerNotificationNavAction = "market" | "off-books" | "spill-job" | "blackjack" | "intro";

export interface PlayerNotification {
  type: PlayerNotificationType;
  /** Keys in `i18n/catalog` for `tr(locale, messageKey)` */
  messageKey: string;
  /** Where tapping this row navigates */
  action: PlayerNotificationNavAction;
}

export interface StoredProgress {
  /** Persisted UI mute for procedural + Phaser-driven SFX */
  uiSoundMuted?: boolean;
  /** UI language; omitted in storage defaults to English */
  locale?: AppLocale;
}

export interface LiveDataState {
  authStatus: LiveDataStatus;
  sessionKind: LiveSessionKind;
  authMessage: string;
  dashboardMessage: string;
  silentLoginCode: string | null;
  appToken: string | null;
  appUserId: string | null;
  displayName: string | null;
  tiktokOpenId: string | null;
  sessionExpiresAt: string | null;
}

/** `#/gatcha` — phases aligned with locked-result-before-animation flow (RNG mocked locally until API exists). */
export type SlotMachinePhase =
  | "ready"
  | "spin_pending"
  | "spinning"
  | "reel_stopping"
  | "result"
  | "settlement"
  | "next_spin";

export type SlotSymbolId = "seven" | "cherry" | "star" | "coin" | "skull";

export type SlotTier = "lose" | "small" | "big" | "jackpot";

export interface SlotSpinHistoryRow {
  spinId: string;
  bet: number;
  payoutCoins: number;
  tier: SlotTier;
  symbols: readonly [SlotSymbolId, SlotSymbolId, SlotSymbolId];
  settledAt: number;
}

/** Copilot line under reels — looked up via i18n. */
export type SlotNpcLineKey =
  | "slotNpcBumpBankroll"
  | "slotNpcSpinPending"
  | "slotNpcStoppingReel1"
  | "slotNpcStoppingReel2"
  | "slotNpcResultLose"
  | "slotNpcResultWin"
  | "slotNpcVaultedWin"
  | "slotNpcVaultedEven"
  | "slotNpcSettlementReplay"
  | "slotNpcReadyIntro";

export interface SlotNpcLine {
  key: SlotNpcLineKey;
  vars?: Record<string, string | number>;
}

export interface SlotMachineState {
  phase: SlotMachinePhase;
  coins: number;
  bet: number;
  spinId: string | null;
  lockedSymbols: readonly [SlotSymbolId, SlotSymbolId, SlotSymbolId] | null;
  lockedTier: SlotTier | null;
  committedBet: number | null;
  pendingPayoutCoins: number;
  displaySymbols: readonly [SlotSymbolId, SlotSymbolId, SlotSymbolId];
  reelsSpinning: boolean;
  reelsStoppedMask: readonly [boolean, boolean, boolean];
  lastNpcLine: SlotNpcLine | null;
  toastError: string | null;
  settledSpinIds: string[];
  history: SlotSpinHistoryRow[];
}

export type MarketDealKind = "buff" | "deal" | "junk";

export type MarketDealId =
  | "double_token"
  | "high_roller"
  | "lucky_chip"
  | "cheap_chips"
  | "mystery_ticket"
  | "boss_old_boot"
  | "fake_chip";

export interface MarketDeal {
  id: MarketDealId;
  kind: MarketDealKind;
  cost: number;
  conservativeExpectedValue: number;
  /** i18n catalog keys */
  titleKey: string;
  blurbKey: string;
  taken: boolean;
}

export interface MarketResult {
  dealId: MarketDealId;
  balance: number;
  netDelta: number;
  headline: string;
  detail: string;
  npcLine: string;
}

export interface MarketState {
  storyDay: number;
  deals: TiktokMarketDeal[];
  takenDealIds: MarketDealId[];
  lastResult: MarketResult | null;
}

export interface AppState {
  activeTab: AppTab;
  /** Ephemeral non-persisted UI toast for blocked or informative taps. */
  toastMessage: string | null;
  runtimeMode: RuntimeMode;
  runtimeMessage: string;
  bestTake: number;
  runCount: number;
  lastEnding: string;
  /** Persistent wallet shown outside active runs and spent in `#/market`. */
  cash: number;
  /** 1-based story day (Day 1, Day 2, …); advanced when a run settles back to intro. */
  storyDay: number;
  /** Newest first — filled whenever a story day rolls over. */
  storyDayJournal: StoryDayJournalEntry[];
  /** Ephemeral UI state for the story-day orb drawer. */
  daySleepHudOpen: boolean;
  /** zh | en — drives chrome copy + primary info screens */
  locale: AppLocale;
  /** When true, UI + Phaser/WebAudio SFX stay silent */
  uiSoundMuted: boolean;
  play: PlayState;
  live: LiveDataState;
  eventLog: string[];
  gatchaSlot: SlotMachineState;
  /** Achievement screen: badge list expanded under the Badges panel head */
  achievementBadgesOpen: boolean;
  /** Ephemeral in-page tab for the `#/privacy-policy` legal screen. */
  legalDocumentTab?: LegalDocumentTab;
  /** Deterministic Daily Black Market progress for the current story day. */
  market: MarketState;
  /** Scratch ↔ slots ↔ blackjack engagement inventory + last resolver output */
  hubEngagement: HubEngagementState;
  /** Post-day-roll nudges (max 2); persisted until dismissed by navigation */
  pendingPlayerNotifications: PlayerNotification[];
}

export interface AppRoute {
  tab: AppTab;
  stage?: PlayStage;
  blackjackSegment?: BlackjackRouteSegment;
  scratchLotterySegment?: ScratchLotteryRouteSegment;
  offBooksSegment?: OffBooksRouteSegment;
  legalDocumentTab?: LegalDocumentTab;
}
