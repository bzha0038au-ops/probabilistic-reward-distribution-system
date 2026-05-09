import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import {
  tiktokBlackjackPhaseValues,
  tiktokBlackjackVenuePhaseValues,
  tiktokMarketDealIdValues,
  tiktokNotificationActionValues,
  tiktokNotificationTypeValues,
  tiktokOffBooksPhaseValues,
  tiktokPendingBuffConsumeValues,
  tiktokPendingBuffKindValues,
  tiktokRunStageValues,
  tiktokScratchLotteryOutcomeValues,
  tiktokScratchLotteryPhaseValues,
  tiktokScratchLotterySkuValues,
  tiktokSlotPhaseValues,
  tiktokSlotTierValues,
} from "@reward/shared-types/tiktok";

const tiktokSessionStatusValues = ["active", "revoked", "expired"] as const;
const tiktokContextKindValues = [
  "home",
  "run",
  "scratch_card",
  "slot",
  "blackjack",
  "off_books",
] as const;
const tiktokBuffStatusValues = ["active", "consumed"] as const;
const tiktokBlackjackSessionStatusValues = ["active", "closed"] as const;
const tiktokIdempotencyStatusValues = ["in_progress", "completed"] as const;
const tiktokOffBooksOutcomeValues = ["success", "partial", "fail"] as const;
const tiktokSpillResultValues = ["perfect", "good", "bad"] as const;

export const tiktokPlayers = pgTable(
  "tiktok_players",
  {
    id: serial("id").primaryKey(),
    openId: varchar("open_id", { length: 128 }).notNull(),
    clientKey: varchar("client_key", { length: 255 }),
    locale: varchar("locale", { length: 8 }),
    displayName: varchar("display_name", { length: 255 }),
    avatarUrl: varchar("avatar_url", { length: 512 }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    openIdUnique: uniqueIndex("tiktok_players_open_id_unique").on(table.openId),
    updatedIdx: index("tiktok_players_updated_idx").on(table.updatedAt),
  }),
);

export const tiktokOauthTokens = pgTable(
  "tiktok_oauth_tokens",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    accessTokenCiphertext: varchar("access_token_ciphertext", {
      length: 1024,
    }).notNull(),
    refreshTokenCiphertext: varchar("refresh_token_ciphertext", {
      length: 1024,
    }).notNull(),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }).notNull(),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }).notNull(),
    tokenType: varchar("token_type", { length: 32 }).notNull().default("Bearer"),
    scope: varchar("scope", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    playerUnique: uniqueIndex("tiktok_oauth_tokens_player_unique").on(
      table.playerId,
    ),
    accessExpiryIdx: index("tiktok_oauth_tokens_access_exp_idx").on(
      table.accessTokenExpiresAt,
    ),
  }),
);

export const tiktokSessions = pgTable(
  "tiktok_sessions",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    jti: varchar("jti", { length: 64 }).notNull(),
    status: varchar("status", {
      length: 16,
      enum: tiktokSessionStatusValues,
    })
      .notNull()
      .default("active"),
    ip: varchar("ip", { length: 64 }),
    userAgent: varchar("user_agent", { length: 255 }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedReason: varchar("revoked_reason", { length: 120 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    jtiUnique: uniqueIndex("tiktok_sessions_jti_unique").on(table.jti),
    playerStatusIdx: index("tiktok_sessions_player_status_idx").on(
      table.playerId,
      table.status,
      table.updatedAt,
    ),
    expiresIdx: index("tiktok_sessions_expires_idx").on(table.expiresAt),
  }),
);

export const tiktokWallets = pgTable(
  "tiktok_wallets",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    landingCash: integer("landing_cash").notNull().default(100),
    runVault: integer("run_vault"),
    scratchCardCoins: integer("scratch_card_coins").notNull().default(100),
    slotCoins: integer("slot_coins").notNull().default(100),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    playerUnique: uniqueIndex("tiktok_wallets_player_unique").on(table.playerId),
  }),
);

export const tiktokStoryState = pgTable(
  "tiktok_story_state",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    runCount: integer("run_count").notNull().default(0),
    bestTake: integer("best_take").notNull().default(0),
    lastEnding: varchar("last_ending", { length: 120 })
      .notNull()
      .default("lastEndingWalkAwayMoney"),
    storyDay: integer("story_day").notNull().default(1),
    hubEngagement: jsonb("hub_engagement").notNull(),
    activeContextKind: varchar("active_context_kind", {
      length: 24,
      enum: tiktokContextKindValues,
    })
      .notNull()
      .default("home"),
    activeRunId: integer("active_run_id"),
    activeScratchCardId: integer("active_scratch_card_id"),
    activeSlotSpinId: integer("active_slot_spin_id"),
    activeOffBooksRunId: integer("active_off_books_run_id"),
    activeBlackjackSessionId: integer("active_blackjack_session_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    playerUnique: uniqueIndex("tiktok_story_state_player_unique").on(
      table.playerId,
    ),
    playerContextIdx: index("tiktok_story_state_player_context_idx").on(
      table.playerId,
      table.activeContextKind,
    ),
  }),
);

export const tiktokStoryJournal = pgTable(
  "tiktok_story_journal",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    endedDay: integer("ended_day").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    playerCreatedIdx: index("tiktok_story_journal_player_created_idx").on(
      table.playerId,
      table.createdAt,
    ),
  }),
);

export const tiktokNotifications = pgTable(
  "tiktok_notifications",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    type: varchar("type", {
      length: 16,
      enum: tiktokNotificationTypeValues,
    }).notNull(),
    messageKey: varchar("message_key", { length: 160 }).notNull(),
    action: varchar("action", {
      length: 24,
      enum: tiktokNotificationActionValues,
    }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    playerCreatedIdx: index("tiktok_notifications_player_created_idx").on(
      table.playerId,
      table.createdAt,
    ),
    playerPendingIdx: index("tiktok_notifications_player_pending_idx").on(
      table.playerId,
      table.consumedAt,
      table.createdAt,
    ),
  }),
);

export const tiktokMarketRotations = pgTable(
  "tiktok_market_rotations",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    storyDay: integer("story_day").notNull(),
    deals: jsonb("deals").notNull(),
    takenDealIds: jsonb("taken_deal_ids").notNull(),
    lastResult: jsonb("last_result"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    playerDayUnique: uniqueIndex("tiktok_market_rotations_player_day_unique").on(
      table.playerId,
      table.storyDay,
    ),
  }),
);

export const tiktokPendingBuffs = pgTable(
  "tiktok_pending_buffs",
  {
    id: serial("id").primaryKey(),
    publicId: varchar("public_id", { length: 128 }).notNull(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    kind: varchar("kind", {
      length: 32,
      enum: tiktokPendingBuffKindValues,
    }).notNull(),
    consumesOn: varchar("consumes_on", {
      length: 16,
      enum: tiktokPendingBuffConsumeValues,
    }).notNull(),
    status: varchar("status", {
      length: 16,
      enum: tiktokBuffStatusValues,
    })
      .notNull()
      .default("active"),
    sourceDealId: varchar("source_deal_id", {
      length: 32,
      enum: tiktokMarketDealIdValues,
    }),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    publicIdUnique: uniqueIndex("tiktok_pending_buffs_public_id_unique").on(
      table.publicId,
    ),
    playerStatusIdx: index("tiktok_pending_buffs_player_status_idx").on(
      table.playerId,
      table.status,
      table.createdAt,
    ),
  }),
);

export const tiktokRuns = pgTable(
  "tiktok_runs",
  {
    id: serial("id").primaryKey(),
    publicId: varchar("public_id", { length: 128 }).notNull(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    stage: varchar("stage", { length: 24, enum: tiktokRunStageValues })
      .notNull()
      .default("ticket"),
    runCountSnapshot: integer("run_count_snapshot").notNull(),
    storyDaySnapshot: integer("story_day_snapshot").notNull(),
    scratchTotal: integer("scratch_total").notNull().default(20),
    rexStake: integer("rex_stake").notNull().default(0),
    lastEnding: varchar("last_ending", { length: 120 }),
    bossLoan: jsonb("boss_loan"),
    ticket: jsonb("ticket").notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    publicIdUnique: uniqueIndex("tiktok_runs_public_id_unique").on(
      table.publicId,
    ),
    playerActiveIdx: index("tiktok_runs_player_active_idx").on(
      table.playerId,
      table.closedAt,
      table.updatedAt,
    ),
  }),
);

export const tiktokScratchCards = pgTable(
  "tiktok_scratch_cards",
  {
    id: serial("id").primaryKey(),
    publicId: varchar("public_id", { length: 128 }).notNull(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    runId: integer("run_id"),
    phase: varchar("phase", {
      length: 24,
      enum: tiktokScratchLotteryPhaseValues,
    })
      .notNull()
      .default("shop"),
    sku: varchar("sku", { length: 16, enum: tiktokScratchLotterySkuValues }),
    panelSymbols: jsonb("panel_symbols"),
    result: jsonb("result"),
    basePayout: integer("base_payout").notNull().default(0),
    finalPayout: integer("final_payout").notNull().default(0),
    scratchRatio: numeric("scratch_ratio", { precision: 5, scale: 4 })
      .notNull()
      .default("0"),
    settledAt: timestamp("settled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    publicIdUnique: uniqueIndex("tiktok_scratch_cards_public_id_unique").on(
      table.publicId,
    ),
    playerCreatedIdx: index("tiktok_scratch_cards_player_created_idx").on(
      table.playerId,
      table.createdAt,
    ),
  }),
);

export const tiktokSlotSpins = pgTable(
  "tiktok_slot_spins",
  {
    id: serial("id").primaryKey(),
    publicId: varchar("public_id", { length: 128 }).notNull(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    phase: varchar("phase", { length: 24, enum: tiktokSlotPhaseValues })
      .notNull()
      .default("ready"),
    bet: integer("bet").notNull(),
    committedBet: integer("committed_bet"),
    lockedSymbols: jsonb("locked_symbols"),
    lockedTier: varchar("locked_tier", {
      length: 16,
      enum: tiktokSlotTierValues,
    }),
    pendingPayoutCoins: integer("pending_payout_coins").notNull().default(0),
    finalPayoutCoins: integer("final_payout_coins").notNull().default(0),
    usedFreeSpin: boolean("used_free_spin").notNull().default(false),
    settledAt: timestamp("settled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    publicIdUnique: uniqueIndex("tiktok_slot_spins_public_id_unique").on(
      table.publicId,
    ),
    playerCreatedIdx: index("tiktok_slot_spins_player_created_idx").on(
      table.playerId,
      table.createdAt,
    ),
  }),
);

export const tiktokOffBooksRuns = pgTable(
  "tiktok_off_books_runs",
  {
    id: serial("id").primaryKey(),
    publicId: varchar("public_id", { length: 128 }).notNull(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    phase: varchar("phase", {
      length: 16,
      enum: tiktokOffBooksPhaseValues,
    })
      .notNull()
      .default("board"),
    heat: numeric("heat", { precision: 3, scale: 1 }).notNull().default("0"),
    selectedId: varchar("selected_id", { length: 128 }),
    jobs: jsonb("jobs").notNull(),
    currentJob: jsonb("current_job"),
    lastSettlement: jsonb("last_settlement"),
    psych: jsonb("psych").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    publicIdUnique: uniqueIndex("tiktok_off_books_runs_public_id_unique").on(
      table.publicId,
    ),
    playerCreatedIdx: index("tiktok_off_books_runs_player_created_idx").on(
      table.playerId,
      table.createdAt,
    ),
  }),
);

export const tiktokSpillRounds = pgTable(
  "tiktok_spill_rounds",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    metrics: jsonb("metrics").notNull(),
    result: varchar("result", { length: 16, enum: tiktokSpillResultValues })
      .notNull(),
    multiplier: numeric("multiplier", { precision: 6, scale: 2 }).notNull(),
    baseReward: integer("base_reward").notNull(),
    finalReward: integer("final_reward").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    playerCreatedIdx: index("tiktok_spill_rounds_player_created_idx").on(
      table.playerId,
      table.createdAt,
    ),
  }),
);

export const tiktokBlackjackSessions = pgTable(
  "tiktok_blackjack_sessions",
  {
    id: serial("id").primaryKey(),
    publicId: varchar("public_id", { length: 128 }).notNull(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    status: varchar("status", {
      length: 16,
      enum: tiktokBlackjackSessionStatusValues,
    })
      .notNull()
      .default("active"),
    venuePhase: varchar("venue_phase", {
      length: 16,
      enum: tiktokBlackjackVenuePhaseValues,
    })
      .notNull()
      .default("lobby"),
    phase: varchar("phase", { length: 24, enum: tiktokBlackjackPhaseValues })
      .notNull()
      .default("betting"),
    sessionSnapshot: jsonb("session_snapshot").notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    publicIdUnique: uniqueIndex(
      "tiktok_blackjack_sessions_public_id_unique",
    ).on(table.publicId),
    playerStatusIdx: index("tiktok_blackjack_sessions_player_status_idx").on(
      table.playerId,
      table.status,
      table.updatedAt,
    ),
  }),
);

export const tiktokIdempotencyKeys = pgTable(
  "tiktok_idempotency_keys",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => tiktokPlayers.id, { onDelete: "cascade" }),
    routeKey: varchar("route_key", { length: 120 }).notNull(),
    idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull(),
    requestHash: varchar("request_hash", { length: 128 }).notNull(),
    status: varchar("status", {
      length: 16,
      enum: tiktokIdempotencyStatusValues,
    })
      .notNull()
      .default("in_progress"),
    resourceType: varchar("resource_type", { length: 64 }),
    resourceId: varchar("resource_id", { length: 128 }),
    response: jsonb("response"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    playerRouteKeyUnique: uniqueIndex(
      "tiktok_idempotency_player_route_key_unique",
    ).on(table.playerId, table.routeKey, table.idempotencyKey),
    expiresIdx: index("tiktok_idempotency_expires_idx").on(table.expiresAt),
  }),
);
