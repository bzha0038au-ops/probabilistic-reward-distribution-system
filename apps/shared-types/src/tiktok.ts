import { z } from "zod";

export const tiktokSessionTransportValues = [
  "httpOnly_cookie",
  "bearer",
] as const;
export const TiktokSessionTransportSchema = z.enum(
  tiktokSessionTransportValues,
);
export type TiktokSessionTransport = z.infer<
  typeof TiktokSessionTransportSchema
>;

export const tiktokLocaleValues = ["en", "zh"] as const;
export const TiktokLocaleSchema = z.enum(tiktokLocaleValues);
export type TiktokLocale = z.infer<typeof TiktokLocaleSchema>;

export const tiktokNotificationTypeValues = [
  "job",
  "loan",
  "market",
  "game",
  "spill",
] as const;
export const TiktokNotificationTypeSchema = z.enum(
  tiktokNotificationTypeValues,
);
export type TiktokNotificationType = z.infer<
  typeof TiktokNotificationTypeSchema
>;

export const tiktokNotificationActionValues = [
  "market",
  "off-books",
  "spill-job",
  "blackjack",
  "intro",
] as const;
export const TiktokNotificationActionSchema = z.enum(
  tiktokNotificationActionValues,
);
export type TiktokNotificationAction = z.infer<
  typeof TiktokNotificationActionSchema
>;

export const TiktokPlayerNotificationSchema = z.object({
  type: TiktokNotificationTypeSchema,
  messageKey: z.string().min(1).max(160),
  action: TiktokNotificationActionSchema,
});
export type TiktokPlayerNotification = z.infer<
  typeof TiktokPlayerNotificationSchema
>;

export const TiktokStoryJournalEntrySchema = z.object({
  endedDay: z.number().int().positive(),
});
export type TiktokStoryJournalEntry = z.infer<
  typeof TiktokStoryJournalEntrySchema
>;

export const TiktokSessionSchema = z.object({
  transport: TiktokSessionTransportSchema,
  appToken: z.string().min(1).optional(),
  appUserId: z.string().min(1),
  tiktokOpenId: z.string().min(1),
  expiresAt: z.string().datetime().optional(),
});
export type TiktokSession = z.infer<typeof TiktokSessionSchema>;

export const TiktokPlayerProfileSchema = z.object({
  appUserId: z.string().min(1),
  tiktokOpenId: z.string().min(1),
  displayName: z.string().max(255).nullable().optional(),
  avatarUrl: z.string().url().nullable().optional(),
});
export type TiktokPlayerProfile = z.infer<typeof TiktokPlayerProfileSchema>;

export const TiktokWalletSnapshotSchema = z.object({
  landingCash: z.number().int().nonnegative(),
  runVault: z.number().int().nonnegative().nullable(),
  scratchCardCoins: z.number().int().nonnegative(),
  slotCoins: z.number().int().nonnegative(),
});
export type TiktokWalletSnapshot = z.infer<typeof TiktokWalletSnapshotSchema>;

export const tiktokPendingBuffKindValues = [
  "scratch_double",
  "rex_x3",
  "lucky_chip",
] as const;
export const TiktokPendingBuffKindSchema = z.enum(
  tiktokPendingBuffKindValues,
);
export type TiktokPendingBuffKind = z.infer<
  typeof TiktokPendingBuffKindSchema
>;

export const tiktokPendingBuffConsumeValues = [
  "scratch",
  "rex",
  "any",
] as const;
export const TiktokPendingBuffConsumeSchema = z.enum(
  tiktokPendingBuffConsumeValues,
);
export type TiktokPendingBuffConsume = z.infer<
  typeof TiktokPendingBuffConsumeSchema
>;

export const TiktokPendingBuffSchema = z.object({
  id: z.string().min(1),
  kind: TiktokPendingBuffKindSchema,
  consumesOn: TiktokPendingBuffConsumeSchema,
});
export type TiktokPendingBuff = z.infer<typeof TiktokPendingBuffSchema>;

export const tiktokHubLastOutcomeResultValues = [
  "win",
  "lose",
  "push",
  "jackpot",
] as const;
export const TiktokHubLastOutcomeResultSchema = z.enum(
  tiktokHubLastOutcomeResultValues,
);
export type TiktokHubLastOutcomeResult = z.infer<
  typeof TiktokHubLastOutcomeResultSchema
>;

export const TiktokHubDropSchema = z.object({
  kind: z.string().min(1).max(64),
  quantity: z.number().int().positive(),
});
export type TiktokHubDrop = z.infer<typeof TiktokHubDropSchema>;

export const TiktokHubLastOutcomeSchema = z.object({
  result: TiktokHubLastOutcomeResultSchema,
  reward: z.number().int(),
  multiplier: z.number().positive().optional(),
  drop: TiktokHubDropSchema.nullable().optional(),
  npcLine: z.string().max(255).optional(),
});
export type TiktokHubLastOutcome = z.infer<typeof TiktokHubLastOutcomeSchema>;

export const TiktokHubEngagementSnapshotSchema = z.object({
  freeSlotSpins: z.number().int().nonnegative(),
  blackjackDoubleTokens: z.number().int().nonnegative(),
  highMultiplierTickets: z.number().int().nonnegative(),
  lastOutcome: TiktokHubLastOutcomeSchema.nullable().optional(),
});
export type TiktokHubEngagementSnapshot = z.infer<
  typeof TiktokHubEngagementSnapshotSchema
>;

export const TiktokStorySnapshotSchema = z.object({
  runCount: z.number().int().nonnegative(),
  bestTake: z.number().int().nonnegative(),
  lastEnding: z.string().min(1),
  storyDay: z.number().int().positive(),
  storyDayJournal: z.array(TiktokStoryJournalEntrySchema),
  pendingPlayerNotifications: z.array(TiktokPlayerNotificationSchema),
});
export type TiktokStorySnapshot = z.infer<typeof TiktokStorySnapshotSchema>;

export const tiktokMarketDealKindValues = ["buff", "deal", "junk"] as const;
export const TiktokMarketDealKindSchema = z.enum(tiktokMarketDealKindValues);
export type TiktokMarketDealKind = z.infer<typeof TiktokMarketDealKindSchema>;

export const tiktokMarketDealIdValues = [
  "double_token",
  "high_roller",
  "lucky_chip",
  "cheap_chips",
  "mystery_ticket",
  "boss_old_boot",
  "fake_chip",
] as const;
export const TiktokMarketDealIdSchema = z.enum(tiktokMarketDealIdValues);
export type TiktokMarketDealId = z.infer<typeof TiktokMarketDealIdSchema>;

export const TiktokMarketDealSchema = z.object({
  id: TiktokMarketDealIdSchema,
  kind: TiktokMarketDealKindSchema,
  cost: z.number().int().nonnegative(),
  conservativeExpectedValue: z.number().nonnegative(),
  titleKey: z.string().min(1).max(120),
  blurbKey: z.string().min(1).max(120),
  taken: z.boolean(),
});
export type TiktokMarketDeal = z.infer<typeof TiktokMarketDealSchema>;

export const TiktokMarketResultSchema = z.object({
  dealId: TiktokMarketDealIdSchema,
  balance: z.number().int().nonnegative(),
  netDelta: z.number().int(),
  headline: z.string().min(1).max(255),
  detail: z.string().min(1).max(255),
  npcLine: z.string().min(1).max(255),
});
export type TiktokMarketResult = z.infer<typeof TiktokMarketResultSchema>;

export const TiktokMarketSnapshotSchema = z.object({
  storyDay: z.number().int().positive(),
  deals: z.array(TiktokMarketDealSchema),
  takenDealIds: z.array(TiktokMarketDealIdSchema),
  lastResult: TiktokMarketResultSchema.nullable(),
});
export type TiktokMarketSnapshot = z.infer<typeof TiktokMarketSnapshotSchema>;

export const tiktokRunStageValues = [
  "ticket",
  "decision",
  "ticket-final",
  "bust",
  "ticket-win",
  "walk-away",
] as const;
export const TiktokRunStageSchema = z.enum(tiktokRunStageValues);
export type TiktokRunStage = z.infer<typeof TiktokRunStageSchema>;

export const tiktokRunTicketSlotKindValues = [
  "cash",
  "multiplier",
  "bust",
  null,
] as const;
export const TiktokRunTicketSlotKindSchema = z.enum([
  "cash",
  "multiplier",
  "bust",
]);

export const TiktokBossLoanSchema = z.object({
  amount: z.number().int().positive(),
  repayAmount: z.number().int().positive(),
  isActive: z.boolean(),
});
export type TiktokBossLoan = z.infer<typeof TiktokBossLoanSchema>;

export const TiktokRunTicketSlotSchema = z.object({
  id: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  revealed: z.boolean(),
  label: z.string().max(32).nullable(),
  kind: TiktokRunTicketSlotKindSchema.nullable(),
  amount: z.number().int().nullable(),
});
export type TiktokRunTicketSlot = z.infer<typeof TiktokRunTicketSlotSchema>;

export const TiktokRunSnapshotSchema = z.object({
  runId: z.string().min(1),
  stage: TiktokRunStageSchema,
  runCount: z.number().int().nonnegative(),
  storyDay: z.number().int().positive(),
  scratchTotal: z.number().int().nonnegative(),
  rexStake: z.number().int().nonnegative(),
  lastEnding: z.string().nullable(),
  bossLoan: TiktokBossLoanSchema.nullable(),
  pendingBuffs: z.array(TiktokPendingBuffSchema),
  ticket: z.object({
    slots: z.array(TiktokRunTicketSlotSchema).length(3),
  }),
});
export type TiktokRunSnapshot = z.infer<typeof TiktokRunSnapshotSchema>;

export const tiktokScratchLotterySkuValues = [
  "cheap",
  "normal",
  "risky",
] as const;
export const TiktokScratchLotterySkuSchema = z.enum(
  tiktokScratchLotterySkuValues,
);
export type TiktokScratchLotterySku = z.infer<
  typeof TiktokScratchLotterySkuSchema
>;

export const tiktokScratchSkuPriceMap = {
  cheap: 100,
  normal: 250,
  risky: 500,
} as const satisfies Record<TiktokScratchLotterySku, number>;

export const getTiktokScratchSkuPrice = (sku: TiktokScratchLotterySku) =>
  tiktokScratchSkuPriceMap[sku];

export const tiktokScratchLotteryPhaseValues = [
  "shop",
  "purchase_pending",
  "card_ready",
  "scratching",
  "reveal_pending",
  "result",
] as const;
export const TiktokScratchLotteryPhaseSchema = z.enum(
  tiktokScratchLotteryPhaseValues,
);
export type TiktokScratchLotteryPhase = z.infer<
  typeof TiktokScratchLotteryPhaseSchema
>;

export const tiktokScratchLotteryOutcomeValues = [
  "win",
  "lose",
  "bonus",
] as const;
export const TiktokScratchLotteryOutcomeSchema = z.enum(
  tiktokScratchLotteryOutcomeValues,
);
export type TiktokScratchLotteryOutcome = z.infer<
  typeof TiktokScratchLotteryOutcomeSchema
>;

export const tiktokScratchLotterySymbolKindValues = [
  "seven",
  "star",
  "diamond",
  "heart",
  "club",
  "coin",
] as const;
export const TiktokScratchLotterySymbolKindSchema = z.enum(
  tiktokScratchLotterySymbolKindValues,
);
export type TiktokScratchLotterySymbolKind = z.infer<
  typeof TiktokScratchLotterySymbolKindSchema
>;

export const TiktokScratchLotteryPanelSymbolSchema = z.object({
  kind: TiktokScratchLotterySymbolKindSchema,
  glyph: z.string().min(1).max(8),
});
export type TiktokScratchLotteryPanelSymbol = z.infer<
  typeof TiktokScratchLotteryPanelSymbolSchema
>;

export const TiktokScratchLotteryResultSchema = z.object({
  kind: TiktokScratchLotteryOutcomeSchema,
  payoutCoins: z.number().int().nonnegative(),
  labelMessageKey: z.string().min(1).max(120),
});
export type TiktokScratchLotteryResult = z.infer<
  typeof TiktokScratchLotteryResultSchema
>;

export const TiktokScratchLotteryHistoryRowSchema = z.object({
  cardId: z.string().min(1),
  sku: TiktokScratchLotterySkuSchema,
  kind: TiktokScratchLotteryOutcomeSchema,
  payoutCoins: z.number().int().nonnegative(),
  settledAt: z.number().int().nonnegative(),
});
export type TiktokScratchLotteryHistoryRow = z.infer<
  typeof TiktokScratchLotteryHistoryRowSchema
>;

export const TiktokScratchLotteryActiveCardSchema = z.object({
  cardId: z.string().min(1),
  sku: TiktokScratchLotterySkuSchema,
  panelSymbols: z.array(TiktokScratchLotteryPanelSymbolSchema).min(1),
  result: TiktokScratchLotteryResultSchema.optional(),
});
export type TiktokScratchLotteryActiveCard = z.infer<
  typeof TiktokScratchLotteryActiveCardSchema
>;

export const TiktokScratchCardSnapshotSchema = z.object({
  coins: z.number().int().nonnegative(),
  phase: TiktokScratchLotteryPhaseSchema,
  history: z.array(TiktokScratchLotteryHistoryRowSchema),
  activeCard: TiktokScratchLotteryActiveCardSchema.nullable(),
});
export type TiktokScratchCardSnapshot = z.infer<
  typeof TiktokScratchCardSnapshotSchema
>;

export const TiktokScratchCardPurchaseResponseSchema = z.object({
  scratchCard: TiktokScratchCardSnapshotSchema,
});
export type TiktokScratchCardPurchaseResponse = z.infer<
  typeof TiktokScratchCardPurchaseResponseSchema
>;

export const TiktokScratchCardRevealResponseSchema = z.object({
  scratchCard: TiktokScratchCardSnapshotSchema,
  rewardPreview: z.object({
    basePayout: z.number().int().nonnegative(),
  }),
});
export type TiktokScratchCardRevealResponse = z.infer<
  typeof TiktokScratchCardRevealResponseSchema
>;

export const TiktokScratchCardSettleResponseSchema = z.object({
  scratchCard: TiktokScratchCardSnapshotSchema,
  hubEngagement: TiktokHubEngagementSnapshotSchema,
  reward: z.object({
    basePayout: z.number().int().nonnegative(),
    finalPayout: z.number().int().nonnegative(),
  }),
});
export type TiktokScratchCardSettleResponse = z.infer<
  typeof TiktokScratchCardSettleResponseSchema
>;

export const tiktokSlotSymbolValues = [
  "seven",
  "cherry",
  "star",
  "coin",
  "skull",
] as const;
export const TiktokSlotSymbolSchema = z.enum(tiktokSlotSymbolValues);
export type TiktokSlotSymbol = z.infer<typeof TiktokSlotSymbolSchema>;

export const tiktokSlotTierValues = [
  "lose",
  "small",
  "big",
  "jackpot",
] as const;
export const TiktokSlotTierSchema = z.enum(tiktokSlotTierValues);
export type TiktokSlotTier = z.infer<typeof TiktokSlotTierSchema>;

export const tiktokSlotPhaseValues = [
  "ready",
  "spinning",
  "result",
  "next_spin",
] as const;
export const TiktokSlotPhaseSchema = z.enum(tiktokSlotPhaseValues);
export type TiktokSlotPhase = z.infer<typeof TiktokSlotPhaseSchema>;

export const TiktokSlotHistoryRowSchema = z.object({
  spinId: z.string().min(1),
  bet: z.number().int().positive(),
  payoutCoins: z.number().int().nonnegative(),
  tier: TiktokSlotTierSchema,
  symbols: z.tuple([
    TiktokSlotSymbolSchema,
    TiktokSlotSymbolSchema,
    TiktokSlotSymbolSchema,
  ]),
  settledAt: z.number().int().nonnegative(),
});
export type TiktokSlotHistoryRow = z.infer<
  typeof TiktokSlotHistoryRowSchema
>;

export const TiktokSlotSnapshotSchema = z.object({
  coins: z.number().int().nonnegative(),
  bet: z.number().int().positive(),
  phase: TiktokSlotPhaseSchema,
  history: z.array(TiktokSlotHistoryRowSchema),
});
export type TiktokSlotSnapshot = z.infer<typeof TiktokSlotSnapshotSchema>;

export const TiktokSlotSpinStartResponseSchema = z.object({
  slot: TiktokSlotSnapshotSchema.extend({
    spinId: z.string().min(1),
    committedBet: z.number().int().positive(),
    lockedSymbols: z.tuple([
      TiktokSlotSymbolSchema,
      TiktokSlotSymbolSchema,
      TiktokSlotSymbolSchema,
    ]),
    lockedTier: TiktokSlotTierSchema,
    pendingPayoutCoins: z.number().int().nonnegative(),
    usedFreeSpin: z.boolean(),
  }),
});
export type TiktokSlotSpinStartResponse = z.infer<
  typeof TiktokSlotSpinStartResponseSchema
>;

export const TiktokSlotSpinSettleResponseSchema = z.object({
  slot: TiktokSlotSnapshotSchema,
  hubEngagement: TiktokHubEngagementSnapshotSchema,
  reward: z.object({
    basePayout: z.number().int().nonnegative(),
    finalPayout: z.number().int().nonnegative(),
  }),
});
export type TiktokSlotSpinSettleResponse = z.infer<
  typeof TiktokSlotSpinSettleResponseSchema
>;

export const tiktokOffBooksPhaseValues = [
  "board",
  "review",
  "settled",
] as const;
export const TiktokOffBooksPhaseSchema = z.enum(tiktokOffBooksPhaseValues);
export type TiktokOffBooksPhase = z.infer<typeof TiktokOffBooksPhaseSchema>;

export const tiktokOffBooksTagValues = [
  "courier",
  "lookout",
  "fence",
  "cleanup",
  "shadow",
] as const;
export const TiktokOffBooksTagSchema = z.enum(tiktokOffBooksTagValues);
export type TiktokOffBooksTag = z.infer<typeof TiktokOffBooksTagSchema>;

export const tiktokOffBooksToolValues = [
  "fixer",
  "lookout",
  "plates",
] as const;
export const TiktokOffBooksToolSchema = z.enum(tiktokOffBooksToolValues);
export type TiktokOffBooksTool = z.infer<typeof TiktokOffBooksToolSchema>;

export const TiktokOffBooksJobSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(255),
  description: z.string().min(1).max(255),
  reward: z.number().int().nonnegative(),
  successRate: z.number().min(0).max(1),
  partialRate: z.number().min(0).max(1),
  failRate: z.number().min(0).max(1),
  partialFraction: z.number().min(0).max(1).optional(),
  bustPenalty: z.number().int().nonnegative().optional(),
  tag: TiktokOffBooksTagSchema.optional(),
});
export type TiktokOffBooksJob = z.infer<typeof TiktokOffBooksJobSchema>;

export const TiktokOffBooksSettlementSchema = z.object({
  result: z.enum(["success", "partial", "fail"]),
  reward: z.number().int().nonnegative(),
  penaltyCharged: z.number().int().nonnegative(),
  newBalance: z.number().int().nonnegative(),
  toolId: TiktokOffBooksToolSchema.nullable(),
});
export type TiktokOffBooksSettlement = z.infer<
  typeof TiktokOffBooksSettlementSchema
>;

export const TiktokOffBooksSnapshotSchema = z.object({
  phase: TiktokOffBooksPhaseSchema,
  heat: z.number().min(0).max(5),
  selectedId: z.string().nullable(),
  jobs: z.array(TiktokOffBooksJobSchema),
  lastSettlement: TiktokOffBooksSettlementSchema.nullable(),
});
export type TiktokOffBooksSnapshot = z.infer<
  typeof TiktokOffBooksSnapshotSchema
>;

export const TiktokOffBooksRunResponseSchema = z.object({
  offBooks: TiktokOffBooksSnapshotSchema,
  wallets: TiktokWalletSnapshotSchema,
});
export type TiktokOffBooksRunResponse = z.infer<
  typeof TiktokOffBooksRunResponseSchema
>;

export const TiktokSpillJobRoundRequestSchema = z.object({
  metrics: z.object({
    overflow: z.boolean(),
    fillRatio: z.number().nonnegative(),
    accuracyRatio: z.number().nonnegative(),
    durationMs: z.number().int().nonnegative(),
    rawTelemetry: z.unknown().optional(),
  }),
});
export type TiktokSpillJobRoundRequest = z.infer<
  typeof TiktokSpillJobRoundRequestSchema
>;

export const TiktokSpillJobRoundResponseSchema = z.object({
  result: z.enum(["perfect", "good", "bad"]),
  multiplier: z.number().nonnegative(),
  finalReward: z.number().int().nonnegative(),
  wallets: TiktokWalletSnapshotSchema,
  bossLoan: TiktokBossLoanSchema.nullable(),
});
export type TiktokSpillJobRoundResponse = z.infer<
  typeof TiktokSpillJobRoundResponseSchema
>;

export const tiktokBlackjackVenuePhaseValues = [
  "lobby",
  "entry_check",
  "seated",
] as const;
export const TiktokBlackjackVenuePhaseSchema = z.enum(
  tiktokBlackjackVenuePhaseValues,
);
export type TiktokBlackjackVenuePhase = z.infer<
  typeof TiktokBlackjackVenuePhaseSchema
>;

export const tiktokBlackjackPhaseValues = [
  "betting",
  "dealing",
  "player",
  "player_turns",
  "dealer",
  "result",
] as const;
export const TiktokBlackjackPhaseSchema = z.enum(
  tiktokBlackjackPhaseValues,
);
export type TiktokBlackjackPhase = z.infer<
  typeof TiktokBlackjackPhaseSchema
>;

export const tiktokBlackjackTableIdValues = [
  "alley",
  "middeck",
  "penthouse",
] as const;
export const TiktokBlackjackTableIdSchema = z.enum(
  tiktokBlackjackTableIdValues,
);
export type TiktokBlackjackTableId = z.infer<
  typeof TiktokBlackjackTableIdSchema
>;

export const tiktokBlackjackSeatOutcomeValues = [
  "win",
  "lose",
  "push",
  "bust",
  "blackjack",
] as const;
export const TiktokBlackjackSeatOutcomeSchema = z.enum(
  tiktokBlackjackSeatOutcomeValues,
);
export type TiktokBlackjackSeatOutcome = z.infer<
  typeof TiktokBlackjackSeatOutcomeSchema
>;

export const TiktokCardSchema = z.object({
  rank: z.string().min(1).max(2),
  suit: z.enum(["hearts", "spades", "diamonds", "clubs"]),
  faceDown: z.boolean().optional(),
});
export type TiktokCard = z.infer<typeof TiktokCardSchema>;

export const TiktokBlackjackSeatSchema = z.object({
  id: z.string().min(1),
  nameKey: z.string().min(1).max(120),
  portrait: z.string().min(1).max(255),
  bet: z.number().int().nonnegative(),
  done: z.boolean(),
  outcome: TiktokBlackjackSeatOutcomeSchema.optional(),
  netGain: z.number().int(),
  cards: z.array(TiktokCardSchema),
});
export type TiktokBlackjackSeat = z.infer<typeof TiktokBlackjackSeatSchema>;

export const TiktokBlackjackLobbyTableSchema = z.object({
  id: TiktokBlackjackTableIdSchema,
  headline: z.string().min(1).max(120),
  tagline: z.string().min(1).max(255),
  entryFee: z.number().int().nonnegative(),
  minBuyIn: z.number().int().nonnegative(),
  maxBuyIn: z.number().int().nonnegative(),
  minBet: z.number().int().nonnegative(),
  maxBet: z.number().int().nonnegative(),
  fateCompBypassesCover: z.boolean(),
  npcCount: z.number().int().nonnegative(),
  canAfford: z.boolean(),
});
export type TiktokBlackjackLobbyTable = z.infer<
  typeof TiktokBlackjackLobbyTableSchema
>;

export const TiktokBlackjackLobbyResponseSchema = z.object({
  storyDay: z.number().int().positive(),
  runCount: z.number().int().nonnegative(),
  wallets: TiktokWalletSnapshotSchema,
  tables: z.array(TiktokBlackjackLobbyTableSchema),
  fatePasses: z.number().int().nonnegative(),
});
export type TiktokBlackjackLobbyResponse = z.infer<
  typeof TiktokBlackjackLobbyResponseSchema
>;

export const TiktokBlackjackRoundResultSchema = z.object({
  sfx: z.string().min(1).max(64),
  lineKey: z.string().min(1).max(120),
  lineVars: z.record(z.union([z.string(), z.number()])).optional(),
  moon: z
    .object({
      lineKey: z.string().min(1).max(120),
      lineVars: z.record(z.union([z.string(), z.number()])).optional(),
    })
    .optional(),
});
export type TiktokBlackjackRoundResult = z.infer<
  typeof TiktokBlackjackRoundResultSchema
>;

export const TiktokBlackjackSessionSnapshotSchema = z.object({
  sessionId: z.string().min(1),
  venuePhase: TiktokBlackjackVenuePhaseSchema,
  phase: TiktokBlackjackPhaseSchema,
  selectedTableId: TiktokBlackjackTableIdSchema.nullable(),
  seatedTableId: TiktokBlackjackTableIdSchema.nullable(),
  pendingBuyIn: z.number().int().nonnegative(),
  railChips: z.number().int().nonnegative(),
  scratchTotal: z.number().int().nonnegative(),
  stagingBet: z.number().int().nonnegative(),
  rexStake: z.number().int().nonnegative(),
  doubled: z.boolean(),
  payoutMultiplier: z.number().positive(),
  lastNetGain: z.number().int(),
  doubleOfferAvailable: z.boolean(),
  fatePasses: z.number().int().nonnegative(),
  dealerSeatId: z.string().nullable(),
  activeSeatId: z.string().nullable(),
  playerHand: z.array(TiktokCardSchema),
  dealerHand: z.array(TiktokCardSchema),
  npcSeats: z.array(TiktokBlackjackSeatSchema),
  roundResult: TiktokBlackjackRoundResultSchema.nullable(),
  hubEngagement: TiktokHubEngagementSnapshotSchema.optional(),
});
export type TiktokBlackjackSessionSnapshot = z.infer<
  typeof TiktokBlackjackSessionSnapshotSchema
>;

export const TiktokHomeActiveContextSchema = z.union([
  z.object({ kind: z.literal("home") }),
  z.object({ kind: z.literal("run"), run: TiktokRunSnapshotSchema }),
  z.object({
    kind: z.literal("scratch_card"),
    scratchCard: TiktokScratchCardSnapshotSchema,
  }),
  z.object({ kind: z.literal("slot"), slot: TiktokSlotSnapshotSchema }),
  z.object({
    kind: z.literal("blackjack"),
    blackjack: TiktokBlackjackSessionSnapshotSchema,
  }),
  z.object({
    kind: z.literal("off_books"),
    offBooks: TiktokOffBooksSnapshotSchema,
  }),
]);
export type TiktokHomeActiveContext = z.infer<
  typeof TiktokHomeActiveContextSchema
>;

export const TiktokHomeBootstrapSchema = z.object({
  session: TiktokSessionSchema,
  player: TiktokPlayerProfileSchema,
  wallets: TiktokWalletSnapshotSchema,
  story: TiktokStorySnapshotSchema,
  hubEngagement: TiktokHubEngagementSnapshotSchema,
  market: TiktokMarketSnapshotSchema,
  pendingBuffs: z.array(TiktokPendingBuffSchema),
  activeContext: TiktokHomeActiveContextSchema,
});
export type TiktokHomeBootstrap = z.infer<
  typeof TiktokHomeBootstrapSchema
>;

export const TiktokSilentLoginRequestSchema = z.object({
  code: z.string().min(1).max(255),
  clientKey: z.string().min(1).max(255).optional(),
  locale: TiktokLocaleSchema.optional(),
  appVersion: z.string().min(1).max(64).optional(),
});
export type TiktokSilentLoginRequest = z.infer<
  typeof TiktokSilentLoginRequestSchema
>;

export const TiktokCreateRunRequestSchema = z.object({
  entry: z.literal("scratch"),
});
export type TiktokCreateRunRequest = z.infer<
  typeof TiktokCreateRunRequestSchema
>;

export const TiktokFinalRevealRequestSchema = z.object({
  slotId: z.literal(2),
});
export type TiktokFinalRevealRequest = z.infer<
  typeof TiktokFinalRevealRequestSchema
>;

export const TiktokRunLoanRequestSchema = z.object({
  amount: z.number().int().positive(),
});
export type TiktokRunLoanRequest = z.infer<
  typeof TiktokRunLoanRequestSchema
>;

export const TiktokRunCloseDayRequestSchema = z.object({
  sourceStage: z.enum(["bust", "walk-away", "blackjack-exit"]),
});
export type TiktokRunCloseDayRequest = z.infer<
  typeof TiktokRunCloseDayRequestSchema
>;

export const TiktokScratchCardPurchaseRequestSchema = z.object({
  sku: TiktokScratchLotterySkuSchema,
});
export type TiktokScratchCardPurchaseRequest = z.infer<
  typeof TiktokScratchCardPurchaseRequestSchema
>;

export const TiktokScratchCardRevealRequestSchema = z.object({
  scratchRatio: z.number().min(0).max(1).optional(),
});
export type TiktokScratchCardRevealRequest = z.infer<
  typeof TiktokScratchCardRevealRequestSchema
>;

export const TiktokScratchCardSettleRequestSchema = z.object({
  settleAttemptId: z.string().min(1).max(128),
});
export type TiktokScratchCardSettleRequest = z.infer<
  typeof TiktokScratchCardSettleRequestSchema
>;

export const TiktokSlotSpinStartRequestSchema = z.object({
  bet: z.number().int().positive(),
});
export type TiktokSlotSpinStartRequest = z.infer<
  typeof TiktokSlotSpinStartRequestSchema
>;

export const TiktokMarketPurchaseResponseSchema = z.object({
  wallets: TiktokWalletSnapshotSchema,
  market: TiktokMarketSnapshotSchema,
  pendingBuffs: z.array(TiktokPendingBuffSchema),
});
export type TiktokMarketPurchaseResponse = z.infer<
  typeof TiktokMarketPurchaseResponseSchema
>;

export const TiktokOffBooksRunRequestSchema = z.object({
  toolId: TiktokOffBooksToolSchema.nullable(),
});
export type TiktokOffBooksRunRequest = z.infer<
  typeof TiktokOffBooksRunRequestSchema
>;

export const TiktokBlackjackEnterRequestSchema = z.object({
  source: z.enum(["landing", "scratch-win", "walk-away"]),
});
export type TiktokBlackjackEnterRequest = z.infer<
  typeof TiktokBlackjackEnterRequestSchema
>;

export const TiktokBlackjackCreateSessionRequestSchema = z.object({
  tableId: TiktokBlackjackTableIdSchema,
  buyIn: z.number().int().positive(),
});
export type TiktokBlackjackCreateSessionRequest = z.infer<
  typeof TiktokBlackjackCreateSessionRequestSchema
>;

export const TiktokBlackjackDealRequestSchema = z.object({
  bet: z.number().int().positive(),
});
export type TiktokBlackjackDealRequest = z.infer<
  typeof TiktokBlackjackDealRequestSchema
>;

export const TiktokBlackjackActionRequestSchema = z.object({
  action: z.enum(["hit", "stand", "double"]),
});
export type TiktokBlackjackActionRequest = z.infer<
  typeof TiktokBlackjackActionRequestSchema
>;
