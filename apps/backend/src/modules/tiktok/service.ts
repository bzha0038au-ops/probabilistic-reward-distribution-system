import { createHash, randomUUID } from "node:crypto";

import {
  tiktokBlackjackSessions,
  tiktokIdempotencyKeys,
  tiktokMarketRotations,
  tiktokNotifications,
  tiktokOauthTokens,
  tiktokOffBooksRuns,
  tiktokPendingBuffs,
  tiktokPlayers,
  tiktokRuns,
  tiktokScratchCards,
  tiktokSessions,
  tiktokSlotSpins,
  tiktokSpillRounds,
  tiktokStoryJournal,
  tiktokStoryState,
  tiktokWallets,
} from "@reward/database";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  isNotNull,
  isNull,
} from "@reward/database/orm";
import {
  TiktokBlackjackActionRequestSchema,
  TiktokCreateRunRequestSchema,
  TiktokBlackjackCreateSessionRequestSchema,
  TiktokBlackjackDealRequestSchema,
  TiktokBlackjackEnterRequestSchema,
  TiktokBlackjackLobbyResponseSchema,
  TiktokBlackjackSessionSnapshotSchema,
  TiktokBossLoanSchema,
  TiktokFinalRevealRequestSchema,
  TiktokHomeBootstrapSchema,
  TiktokHubEngagementSnapshotSchema,
  TiktokMarketPurchaseResponseSchema,
  TiktokMarketResultSchema,
  TiktokMarketSnapshotSchema,
  TiktokOffBooksRunRequestSchema,
  TiktokOffBooksRunResponseSchema,
  TiktokOffBooksSnapshotSchema,
  TiktokPendingBuffSchema,
  TiktokRunCloseDayRequestSchema,
  TiktokRunLoanRequestSchema,
  TiktokRunSnapshotSchema,
  TiktokScratchCardPurchaseRequestSchema,
  TiktokScratchCardPurchaseResponseSchema,
  TiktokScratchCardRevealRequestSchema,
  TiktokScratchCardRevealResponseSchema,
  TiktokScratchCardSettleRequestSchema,
  TiktokScratchCardSettleResponseSchema,
  TiktokScratchCardSnapshotSchema,
  TiktokSilentLoginRequestSchema,
  TiktokSlotSnapshotSchema,
  TiktokSlotSpinSettleResponseSchema,
  TiktokSlotSpinStartRequestSchema,
  TiktokSlotSpinStartResponseSchema,
  TiktokSpillJobRoundRequestSchema,
  TiktokSpillJobRoundResponseSchema,
  TiktokStorySnapshotSchema,
  TiktokWalletSnapshotSchema,
  type TiktokBlackjackActionRequest,
  type TiktokBlackjackEnterRequest,
  type TiktokBlackjackLobbyResponse,
  type TiktokBlackjackSessionSnapshot,
  type TiktokBossLoan,
  type TiktokHomeBootstrap,
  type TiktokHubEngagementSnapshot,
  type TiktokMarketDealId,
  type TiktokMarketPurchaseResponse,
  type TiktokMarketSnapshot,
  type TiktokOffBooksRunResponse,
  type TiktokOffBooksSnapshot,
  type TiktokPendingBuff,
  type TiktokRunSnapshot,
  type TiktokScratchCardPurchaseResponse,
  type TiktokScratchCardRevealResponse,
  type TiktokScratchCardSettleResponse,
  type TiktokScratchCardSnapshot,
  type TiktokSlotSnapshot,
  type TiktokSlotSpinSettleResponse,
  type TiktokSlotSpinStartResponse,
  type TiktokSpillJobRoundResponse,
  type TiktokStorySnapshot,
  type TiktokWalletSnapshot,
} from "@reward/shared-types/tiktok";

import { db, type DbTransaction } from "../../db";
import { getConfig } from "../../shared/config";
import {
  badRequestError,
  conflictError,
  notFoundError,
  serviceUnavailableError,
  unauthorizedError,
} from "../../shared/errors";
import { parseSchema } from "../../shared/validation";
import {
  createTiktokSessionToken,
  type TiktokSessionPayload,
} from "../../shared/tiktok-session";
import {
  applyFinalReveal,
  applyOpeningReveal,
  buildBuffId,
  clampSlotBet,
  createInitialRun,
  createOffBooksBoard,
  createScratchPattern,
  defaultHubEngagement,
  defaultOffBooksPsych,
  defaultStorySnapshot,
  defaultWalletSnapshot,
  evaluateSlotTier,
  generateDailyMarket,
  getScratchSkuPrice,
  OFF_BOOKS_TOOLS,
  payoutForSlotTier,
  resolveBossLoan,
  rollScratchOutcome,
  rollSlotSymbols,
  runOffBooksJob,
  scoreSpillJobRound,
  takeBossLoan,
} from "./logic";
import {
  decryptTikTokOAuthToken,
  encryptTikTokOAuthToken,
  exchangeTikTokCodeForTokens,
  fetchTikTokUserProfileIfAvailable,
  refreshTikTokAccessToken,
} from "./oauth";

type Tx = DbTransaction;

const TOKEN_REFRESH_THRESHOLD_MS = 15 * 60 * 1000;
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

type ActiveContextKind =
  | "home"
  | "run"
  | "scratch_card"
  | "slot"
  | "blackjack"
  | "off_books";

type InternalBlackjackSessionSnapshot = TiktokBlackjackSessionSnapshot & {
  deck: Array<{ rank: string; suit: "hearts" | "spades" | "diamonds" | "clubs"; faceDown?: boolean }>;
  currentBet: number;
  railBeforeHand: number;
  roundResolved: boolean;
};

type ScratchActiveCard = NonNullable<TiktokScratchCardSnapshot["activeCard"]>;

const BLACKJACK_TABLES = [
  {
    id: "alley",
    headline: "Back Alley Felt",
    tagline: "Cheap light. Fast hands.",
    entryFee: 10,
    minBuyIn: 20,
    maxBuyIn: 80,
    minBet: 5,
    maxBet: 20,
    fateCompBypassesCover: false,
    npcCount: 0,
  },
  {
    id: "middeck",
    headline: "Middeck Lounge",
    tagline: "Three seats, less mercy.",
    entryFee: 25,
    minBuyIn: 50,
    maxBuyIn: 160,
    minBet: 10,
    maxBet: 40,
    fateCompBypassesCover: true,
    npcCount: 2,
  },
  {
    id: "penthouse",
    headline: "Penthouse Rail",
    tagline: "Expensive velvet, worse odds.",
    entryFee: 50,
    minBuyIn: 100,
    maxBuyIn: 300,
    minBet: 20,
    maxBet: 75,
    fateCompBypassesCover: true,
    npcCount: 3,
  },
] as const;

const normalizeLocale = (locale: string | null | undefined) =>
  locale === "zh" ? "zh" : "en";

const parseNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const parseWalletSnapshot = (row: typeof tiktokWallets.$inferSelect | null) => {
  const fallback = defaultWalletSnapshot();
  const parsed = parseSchema(
    TiktokWalletSnapshotSchema,
    row
      ? {
          landingCash: row.landingCash,
          runVault: row.runVault,
          scratchCardCoins: row.scratchCardCoins,
          slotCoins: row.slotCoins,
        }
      : fallback,
  );
  return parsed.isValid ? parsed.data : fallback;
};

const parseStorySnapshot = (row: typeof tiktokStoryState.$inferSelect | null) => {
  const fallback = defaultStorySnapshot();
  const parsed = parseSchema(
    TiktokStorySnapshotSchema,
    row
      ? {
          runCount: row.runCount,
          bestTake: row.bestTake,
          lastEnding: row.lastEnding,
          storyDay: row.storyDay,
          storyDayJournal: [],
          pendingPlayerNotifications: [],
        }
      : fallback,
  );
  return parsed.isValid ? parsed.data : fallback;
};

const parseHubEngagement = (value: unknown) => {
  const parsed = parseSchema(TiktokHubEngagementSnapshotSchema, value);
  return parsed.isValid ? parsed.data : defaultHubEngagement();
};

const parseBossLoan = (value: unknown) => {
  const parsed = parseSchema(TiktokBossLoanSchema, value);
  return parsed.isValid ? parsed.data : null;
};

const parseRunRow = (
  row: typeof tiktokRuns.$inferSelect,
  pendingBuffs: TiktokPendingBuff[],
): TiktokRunSnapshot => {
  const rawTicket =
    typeof row.ticket === "object" && row.ticket !== null
      ? row.ticket
      : { slots: [] };
  const raw = {
    runId: row.publicId,
    stage: row.stage,
    runCount: row.runCountSnapshot,
    storyDay: row.storyDaySnapshot,
    scratchTotal: row.scratchTotal,
    rexStake: row.rexStake,
    lastEnding: row.lastEnding,
    bossLoan: parseBossLoan(row.bossLoan),
    pendingBuffs,
    ticket: rawTicket,
  };
  const parsed = TiktokRunSnapshotSchema.parse(raw);
  return {
    ...parsed,
    ticket: {
      slots: parsed.ticket.slots.map((slot) =>
        slot.revealed
          ? slot
          : {
              ...slot,
              label: null,
              kind: null,
              amount: null,
            },
      ),
    },
  };
};

const parseInternalRunRow = (
  row: typeof tiktokRuns.$inferSelect,
  pendingBuffs: TiktokPendingBuff[],
) => {
  return TiktokRunSnapshotSchema.parse({
    runId: row.publicId,
    stage: row.stage,
    runCount: row.runCountSnapshot,
    storyDay: row.storyDaySnapshot,
    scratchTotal: row.scratchTotal,
    rexStake: row.rexStake,
    lastEnding: row.lastEnding,
    bossLoan: parseBossLoan(row.bossLoan),
    pendingBuffs,
    ticket: row.ticket,
  });
};

const parseScratchCardSnapshot = (input: {
  wallet: TiktokWalletSnapshot;
  history: Array<{
    cardId: string;
    sku: "cheap" | "normal" | "risky";
    kind: "win" | "lose" | "bonus";
    payoutCoins: number;
    settledAt: number;
  }>;
  activeCard: TiktokScratchCardSnapshot["activeCard"];
  phase: TiktokScratchCardSnapshot["phase"];
}) =>
  TiktokScratchCardSnapshotSchema.parse({
    coins: input.wallet.scratchCardCoins,
    phase: input.phase,
    history: input.history,
    activeCard: input.activeCard,
  });

const parseSlotSnapshot = (input: {
  wallet: TiktokWalletSnapshot;
  history: TiktokSlotSnapshot["history"];
  phase: TiktokSlotSnapshot["phase"];
  bet: number;
}) =>
  TiktokSlotSnapshotSchema.parse({
    coins: input.wallet.slotCoins,
    bet: input.bet,
    phase: input.phase,
    history: input.history,
  });

const parseOffBooksSnapshot = (input: {
  phase: TiktokOffBooksSnapshot["phase"];
  heat: number;
  selectedId: string | null;
  jobs: TiktokOffBooksSnapshot["jobs"];
  lastSettlement: TiktokOffBooksSnapshot["lastSettlement"];
}) =>
  TiktokOffBooksSnapshotSchema.parse({
    phase: input.phase,
    heat: input.heat,
    selectedId: input.selectedId,
    jobs: input.jobs,
    lastSettlement: input.lastSettlement,
  });

const parseMarketSnapshot = (raw: unknown) => {
  const parsed = parseSchema(TiktokMarketSnapshotSchema, raw);
  if (!parsed.isValid) {
    throw conflictError("TikTok market snapshot is invalid.");
  }
  return parsed.data;
};

const parseBlackjackSessionSnapshot = (raw: unknown) => {
  const value =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};
  const publicSnapshot = TiktokBlackjackSessionSnapshotSchema.parse(value);
  return {
    ...value,
    ...publicSnapshot,
    deck: Array.isArray(value.deck) ? value.deck : [],
    currentBet: parseNumber(value.currentBet, 0),
    railBeforeHand: parseNumber(value.railBeforeHand, publicSnapshot.railChips),
    roundResolved: Boolean(value.roundResolved),
  } as InternalBlackjackSessionSnapshot;
};

const toBlackjackPublicSnapshot = (snapshot: InternalBlackjackSessionSnapshot) =>
  TiktokBlackjackSessionSnapshotSchema.parse({
    sessionId: snapshot.sessionId,
    venuePhase: snapshot.venuePhase,
    phase: snapshot.phase,
    selectedTableId: snapshot.selectedTableId,
    seatedTableId: snapshot.seatedTableId,
    pendingBuyIn: snapshot.pendingBuyIn,
    railChips: snapshot.railChips,
    scratchTotal: snapshot.scratchTotal,
    stagingBet: snapshot.stagingBet,
    rexStake: snapshot.rexStake,
    doubled: snapshot.doubled,
    payoutMultiplier: snapshot.payoutMultiplier,
    lastNetGain: snapshot.lastNetGain,
    doubleOfferAvailable: snapshot.doubleOfferAvailable,
    fatePasses: snapshot.fatePasses,
    dealerSeatId: snapshot.dealerSeatId,
    activeSeatId: snapshot.activeSeatId,
    playerHand: snapshot.playerHand,
    dealerHand: snapshot.dealerHand,
    npcSeats: snapshot.npcSeats,
    roundResult: snapshot.roundResult,
    hubEngagement: snapshot.hubEngagement,
  });

const resolveAllowedOrigins = () =>
  getConfig()
    .tiktokAllowedOrigins.split(",")
    .map((value) => value.trim())
    .filter(Boolean);

const assertAllowedOrigin = (origin: string | null | undefined) => {
  if (!origin) {
    return;
  }

  const allowedOrigins = resolveAllowedOrigins();
  if (!allowedOrigins.includes(origin)) {
    throw unauthorizedError("TikTok Mini origin is not allowed.");
  }
};

const assertClientKey = (clientKey: string | undefined) => {
  const configuredClientKey = getConfig().tiktokClientKey.trim();
  if (!configuredClientKey) {
    throw serviceUnavailableError(
      "TikTok Mini client key is not configured on the backend.",
    );
  }
  if (clientKey && clientKey.trim() !== configuredClientKey) {
    throw unauthorizedError("TikTok Mini client key mismatch.");
  }
};

const ensurePlayerStateRows = async (tx: Tx, playerId: number) => {
  const hubEngagement = defaultHubEngagement();
  await tx
    .insert(tiktokWallets)
    .values({
      playerId,
      landingCash: defaultWalletSnapshot().landingCash,
      runVault: null,
      scratchCardCoins: defaultWalletSnapshot().scratchCardCoins,
      slotCoins: defaultWalletSnapshot().slotCoins,
    })
    .onConflictDoNothing();
  await tx
    .insert(tiktokStoryState)
    .values({
      playerId,
      runCount: 0,
      bestTake: 0,
      lastEnding: defaultStorySnapshot().lastEnding,
      storyDay: 1,
      hubEngagement,
      activeContextKind: "home",
    })
    .onConflictDoNothing();
};

const loadWalletRow = async (tx: Tx, playerId: number) => {
  const [wallet] = await tx
    .select()
    .from(tiktokWallets)
    .where(eq(tiktokWallets.playerId, playerId))
    .limit(1);
  if (!wallet) {
    throw conflictError("TikTok wallet state is missing.");
  }
  return wallet;
};

const loadStoryStateRow = async (tx: Tx, playerId: number) => {
  const [story] = await tx
    .select()
    .from(tiktokStoryState)
    .where(eq(tiktokStoryState.playerId, playerId))
    .limit(1);
  if (!story) {
    throw conflictError("TikTok story state is missing.");
  }
  return story;
};

const loadPendingBuffRows = async (tx: Tx, playerId: number) => {
  const rows = await tx
    .select()
    .from(tiktokPendingBuffs)
    .where(
      and(
        eq(tiktokPendingBuffs.playerId, playerId),
        eq(tiktokPendingBuffs.status, "active"),
      ),
    )
    .orderBy(asc(tiktokPendingBuffs.createdAt));

  return rows.map((row) =>
    TiktokPendingBuffSchema.parse({
      id: row.publicId,
      kind: row.kind,
      consumesOn: row.consumesOn,
    }),
  );
};

const consumePendingBuff = async (
  tx: Tx,
  playerId: number,
  kind: TiktokPendingBuff["kind"],
) => {
  const [row] = await tx
    .select()
    .from(tiktokPendingBuffs)
    .where(
      and(
        eq(tiktokPendingBuffs.playerId, playerId),
        eq(tiktokPendingBuffs.kind, kind),
        eq(tiktokPendingBuffs.status, "active"),
      ),
    )
    .orderBy(asc(tiktokPendingBuffs.createdAt))
    .limit(1);

  if (!row) {
    return null;
  }

  const now = new Date();
  await tx
    .update(tiktokPendingBuffs)
    .set({
      status: "consumed",
      consumedAt: now,
      updatedAt: now,
    })
    .where(eq(tiktokPendingBuffs.id, row.id));

  return row;
};

const replacePendingNotifications = async (tx: Tx, playerId: number, storyDay: number) => {
  const now = new Date();
  await tx
    .update(tiktokNotifications)
    .set({ consumedAt: now })
    .where(
      and(
        eq(tiktokNotifications.playerId, playerId),
        isNull(tiktokNotifications.consumedAt),
      ),
    );

  await tx.insert(tiktokNotifications).values([
    {
      playerId,
      type: "market",
      messageKey: "wakeNudgeMarket",
      action: "market",
    },
    {
      playerId,
      type: storyDay % 2 === 0 ? "job" : "game",
      messageKey: storyDay % 2 === 0 ? "wakeNudgeJob" : "wakeNudgeGame",
      action: storyDay % 2 === 0 ? "off-books" : "blackjack",
    },
  ]);
};

const loadPendingNotifications = async (tx: Tx, playerId: number) => {
  const rows = await tx
    .select()
    .from(tiktokNotifications)
    .where(
      and(
        eq(tiktokNotifications.playerId, playerId),
        isNull(tiktokNotifications.consumedAt),
      ),
    )
    .orderBy(desc(tiktokNotifications.createdAt))
    .limit(2);

  return rows.map((row) => ({
    type: row.type,
    messageKey: row.messageKey,
    action: row.action,
  })) satisfies TiktokStorySnapshot["pendingPlayerNotifications"];
};

const loadStoryJournal = async (tx: Tx, playerId: number) => {
  const rows = await tx
    .select()
    .from(tiktokStoryJournal)
    .where(eq(tiktokStoryJournal.playerId, playerId))
    .orderBy(desc(tiktokStoryJournal.createdAt))
    .limit(40);

  return rows.map((row) => ({ endedDay: row.endedDay }));
};

const loadOrCreateMarketRotation = async (
  tx: Tx,
  playerId: number,
  storyDay: number,
) => {
  let [rotation] = await tx
    .select()
    .from(tiktokMarketRotations)
    .where(
      and(
        eq(tiktokMarketRotations.playerId, playerId),
        eq(tiktokMarketRotations.storyDay, storyDay),
      ),
    )
    .limit(1);

  if (!rotation) {
    const initial = generateDailyMarket(storyDay);
    [rotation] = await tx
      .insert(tiktokMarketRotations)
      .values({
        playerId,
        storyDay,
        deals: initial.deals,
        takenDealIds: initial.takenDealIds,
        lastResult: initial.lastResult,
      })
      .returning();
  }

  return rotation;
};

const buildMarketSnapshot = async (tx: Tx, playerId: number, storyDay: number) => {
  const rotation = await loadOrCreateMarketRotation(tx, playerId, storyDay);
  return parseMarketSnapshot({
    storyDay,
    deals: rotation.deals,
    takenDealIds: rotation.takenDealIds,
    lastResult: rotation.lastResult,
  });
};

const ensureFreshTikTokTokens = async (playerId: number) => {
  const [row] = await db
    .select()
    .from(tiktokOauthTokens)
    .where(eq(tiktokOauthTokens.playerId, playerId))
    .limit(1);

  if (!row) {
    return null;
  }

  if (
    row.accessTokenExpiresAt.getTime() - Date.now() >
    TOKEN_REFRESH_THRESHOLD_MS
  ) {
    return row;
  }

  const refreshed = await refreshTikTokAccessToken(
    decryptTikTokOAuthToken(row.refreshTokenCiphertext),
  );
  const now = new Date();
  const [updated] = await db
    .update(tiktokOauthTokens)
    .set({
      accessTokenCiphertext: encryptTikTokOAuthToken(refreshed.accessToken),
      refreshTokenCiphertext: encryptTikTokOAuthToken(refreshed.refreshToken),
      accessTokenExpiresAt: refreshed.accessTokenExpiresAt,
      refreshTokenExpiresAt: refreshed.refreshTokenExpiresAt,
      tokenType: refreshed.tokenType,
      scope: refreshed.scope,
      updatedAt: now,
    })
    .where(eq(tiktokOauthTokens.id, row.id))
    .returning();
  return updated ?? row;
};

const createIdempotencyFingerprint = (payload: unknown) =>
  createHash("sha256")
    .update(JSON.stringify(payload ?? {}), "utf8")
    .digest("hex");

const withIdempotency = async <T>(params: {
  playerId: number;
  routeKey: string;
  idempotencyKey: string | null | undefined;
  payload: unknown;
  run: () => Promise<T>;
}) => {
  const key = params.idempotencyKey?.trim();
  if (!key) {
    return params.run();
  }

  const requestHash = createIdempotencyFingerprint(params.payload);
  const [existing] = await db
    .select()
    .from(tiktokIdempotencyKeys)
    .where(
      and(
        eq(tiktokIdempotencyKeys.playerId, params.playerId),
        eq(tiktokIdempotencyKeys.routeKey, params.routeKey),
        eq(tiktokIdempotencyKeys.idempotencyKey, key),
      ),
    )
    .limit(1);

  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw conflictError("Idempotency key was already used for a different request.");
    }
    if (existing.status === "completed" && existing.response) {
      return existing.response as T;
    }
    throw conflictError("Idempotent request is still in progress.");
  }

  const expiresAt = new Date(Date.now() + IDEMPOTENCY_TTL_MS);
  const [token] = await db
    .insert(tiktokIdempotencyKeys)
    .values({
      playerId: params.playerId,
      routeKey: params.routeKey,
      idempotencyKey: key,
      requestHash,
      status: "in_progress",
      expiresAt,
    })
    .returning();

  try {
    const result = await params.run();
    await db
      .update(tiktokIdempotencyKeys)
      .set({
        status: "completed",
        response: result,
        updatedAt: new Date(),
      })
      .where(eq(tiktokIdempotencyKeys.id, token.id));
    return result;
  } catch (error) {
    await db.delete(tiktokIdempotencyKeys).where(eq(tiktokIdempotencyKeys.id, token.id));
    throw error;
  }
};

const createSessionEnvelope = (params: {
  token?: string;
  playerId: number;
  openId: string;
  expiresAt?: number;
}) => ({
  transport: "bearer" as const,
  appToken: params.token,
  appUserId: String(params.playerId),
  tiktokOpenId: params.openId,
  expiresAt:
    typeof params.expiresAt === "number"
      ? new Date(params.expiresAt * 1000).toISOString()
      : undefined,
});

const activeRunRowForStory = async (tx: Tx, story: typeof tiktokStoryState.$inferSelect) => {
  if (!story.activeRunId) {
    return null;
  }
  const [run] = await tx
    .select()
    .from(tiktokRuns)
    .where(eq(tiktokRuns.id, story.activeRunId))
    .limit(1);
  return run ?? null;
};

const activeScratchCardRowForStory = async (
  tx: Tx,
  story: typeof tiktokStoryState.$inferSelect,
) => {
  if (!story.activeScratchCardId) {
    return null;
  }
  const [row] = await tx
    .select()
    .from(tiktokScratchCards)
    .where(eq(tiktokScratchCards.id, story.activeScratchCardId))
    .limit(1);
  return row ?? null;
};

const activeSlotRowForStory = async (tx: Tx, story: typeof tiktokStoryState.$inferSelect) => {
  if (!story.activeSlotSpinId) {
    return null;
  }
  const [row] = await tx
    .select()
    .from(tiktokSlotSpins)
    .where(eq(tiktokSlotSpins.id, story.activeSlotSpinId))
    .limit(1);
  return row ?? null;
};

const activeOffBooksRowForStory = async (
  tx: Tx,
  story: typeof tiktokStoryState.$inferSelect,
) => {
  if (!story.activeOffBooksRunId) {
    return null;
  }
  const [row] = await tx
    .select()
    .from(tiktokOffBooksRuns)
    .where(eq(tiktokOffBooksRuns.id, story.activeOffBooksRunId))
    .limit(1);
  return row ?? null;
};

const activeBlackjackRowForStory = async (
  tx: Tx,
  story: typeof tiktokStoryState.$inferSelect,
) => {
  if (!story.activeBlackjackSessionId) {
    return null;
  }
  const [row] = await tx
    .select()
    .from(tiktokBlackjackSessions)
    .where(eq(tiktokBlackjackSessions.id, story.activeBlackjackSessionId))
    .limit(1);
  return row ?? null;
};

const buildScratchCardSnapshotFromRows = async (
  tx: Tx,
  playerId: number,
  wallet: TiktokWalletSnapshot,
  activeRow: typeof tiktokScratchCards.$inferSelect | null,
) => {
  const historyRows = await tx
    .select()
    .from(tiktokScratchCards)
    .where(and(eq(tiktokScratchCards.playerId, playerId), isNotNull(tiktokScratchCards.settledAt)))
    .orderBy(desc(tiktokScratchCards.createdAt))
    .limit(12);

  const history = historyRows
    .filter((row) => row.settledAt)
    .map((row) => ({
      cardId: row.publicId,
      sku: row.sku ?? "cheap",
      kind: (row.result as { kind?: "win" | "lose" | "bonus" } | null)?.kind ?? "lose",
      payoutCoins: row.finalPayout || row.basePayout,
      settledAt: row.settledAt ? row.settledAt.getTime() : Date.now(),
    }));

  const activeCard =
    activeRow && activeRow.phase !== "shop"
      ? {
          cardId: activeRow.publicId,
          sku: activeRow.sku ?? "cheap",
          panelSymbols: Array.isArray(activeRow.panelSymbols)
            ? (activeRow.panelSymbols as ScratchActiveCard["panelSymbols"])
            : [],
          result:
            activeRow.phase === "result" || activeRow.settledAt
              ? (activeRow.result as ScratchActiveCard["result"])
              : undefined,
        }
      : null;

  return parseScratchCardSnapshot({
    wallet,
    history,
    activeCard,
    phase: activeRow?.phase ?? "shop",
  });
};

const buildSlotSnapshotFromRows = async (
  tx: Tx,
  playerId: number,
  wallet: TiktokWalletSnapshot,
  activeRow: typeof tiktokSlotSpins.$inferSelect | null,
) => {
  const historyRows = await tx
    .select()
    .from(tiktokSlotSpins)
    .where(eq(tiktokSlotSpins.playerId, playerId))
    .orderBy(desc(tiktokSlotSpins.createdAt))
    .limit(12);

  const history = historyRows
    .filter((row) => row.settledAt)
    .map((row) => ({
      spinId: row.publicId,
      bet: row.bet,
      payoutCoins: row.finalPayoutCoins,
      tier: row.lockedTier ?? "lose",
      symbols: (row.lockedSymbols ??
        ["skull", "skull", "skull"]) as TiktokSlotSnapshot["history"][number]["symbols"],
      settledAt: row.settledAt ? row.settledAt.getTime() : Date.now(),
    }));

  return parseSlotSnapshot({
    wallet,
    history,
    phase: activeRow?.phase ?? "ready",
    bet: activeRow?.bet ?? 5,
  });
};

const buildOffBooksSnapshotFromRow = (
  row: typeof tiktokOffBooksRuns.$inferSelect | null,
  storyDay: number,
) => {
  if (!row) {
    return parseOffBooksSnapshot({
      phase: "board",
      heat: 0,
      selectedId: null,
      jobs: createOffBooksBoard(storyDay, 0),
      lastSettlement: null,
    });
  }

  return parseOffBooksSnapshot({
    phase: row.phase,
    heat: parseNumber(row.heat, 0),
    selectedId: row.selectedId,
    jobs: Array.isArray(row.jobs)
      ? (row.jobs as TiktokOffBooksSnapshot["jobs"])
      : createOffBooksBoard(storyDay, parseNumber(row.heat, 0)),
    lastSettlement:
      typeof row.lastSettlement === "object" && row.lastSettlement !== null
        ? (row.lastSettlement as TiktokOffBooksSnapshot["lastSettlement"])
        : null,
  });
};

const buildHomeBootstrapTx = async (params: {
  tx: Tx;
  playerId: number;
  openId: string;
  token?: string;
  expiresAt?: number;
}) => {
  const [player] = await params.tx
    .select()
    .from(tiktokPlayers)
    .where(eq(tiktokPlayers.id, params.playerId))
    .limit(1);
  if (!player) {
    throw notFoundError("TikTok player not found.");
  }

  const walletRow = await loadWalletRow(params.tx, params.playerId);
  const storyRow = await loadStoryStateRow(params.tx, params.playerId);
  const wallet = parseWalletSnapshot(walletRow);
  const journal = await loadStoryJournal(params.tx, params.playerId);
  const notifications = await loadPendingNotifications(params.tx, params.playerId);
  const story: TiktokStorySnapshot = {
    ...parseStorySnapshot(storyRow),
    storyDayJournal: journal,
    pendingPlayerNotifications: notifications,
  };
  const hubEngagement = parseHubEngagement(storyRow.hubEngagement);
  const market = await buildMarketSnapshot(
    params.tx,
    params.playerId,
    story.storyDay,
  );
  const activeBuffs = await loadPendingBuffRows(params.tx, params.playerId);

  let activeContext: TiktokHomeBootstrap["activeContext"] = { kind: "home" };
  if (storyRow.activeContextKind === "run") {
    const runRow = await activeRunRowForStory(params.tx, storyRow);
    if (runRow && !runRow.closedAt) {
      activeContext = {
        kind: "run",
        run: parseRunRow(runRow, activeBuffs),
      };
    }
  } else if (storyRow.activeContextKind === "scratch_card") {
    const row = await activeScratchCardRowForStory(params.tx, storyRow);
    activeContext = {
      kind: "scratch_card",
      scratchCard: await buildScratchCardSnapshotFromRows(
        params.tx,
        params.playerId,
        wallet,
        row,
      ),
    };
  } else if (storyRow.activeContextKind === "slot") {
    const row = await activeSlotRowForStory(params.tx, storyRow);
    activeContext = {
      kind: "slot",
      slot: await buildSlotSnapshotFromRows(
        params.tx,
        params.playerId,
        wallet,
        row,
      ),
    };
  } else if (storyRow.activeContextKind === "off_books") {
    const row = await activeOffBooksRowForStory(params.tx, storyRow);
    activeContext = {
      kind: "off_books",
      offBooks: buildOffBooksSnapshotFromRow(row, story.storyDay),
    };
  } else if (storyRow.activeContextKind === "blackjack") {
    const row = await activeBlackjackRowForStory(params.tx, storyRow);
    if (row?.sessionSnapshot) {
      activeContext = {
        kind: "blackjack",
        blackjack: toBlackjackPublicSnapshot(
          parseBlackjackSessionSnapshot(row.sessionSnapshot),
        ),
      };
    }
  }

  return TiktokHomeBootstrapSchema.parse({
    session: createSessionEnvelope({
      token: params.token,
      playerId: params.playerId,
      openId: params.openId,
      expiresAt: params.expiresAt,
    }),
    player: {
      appUserId: String(player.id),
      tiktokOpenId: player.openId,
      displayName: player.displayName,
      avatarUrl: player.avatarUrl,
    },
    wallets: wallet,
    story,
    hubEngagement,
    market,
    pendingBuffs: activeBuffs,
    activeContext,
  });
};

const buildHomeBootstrap = async (params: {
  playerId: number;
  openId: string;
  token?: string;
  expiresAt?: number;
}) =>
  db.transaction(async (tx) =>
    buildHomeBootstrapTx({
      tx,
      playerId: params.playerId,
      openId: params.openId,
      token: params.token,
      expiresAt: params.expiresAt,
    }),
  );

const shuffleCards = (seed: string) => {
  const suits = ["hearts", "spades", "diamonds", "clubs"] as const;
  const ranks = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  const deck = suits.flatMap((suit) =>
    ranks.map((rank) => ({ rank, suit })),
  );
  const rng = (() => {
    let state = createIdempotencyFingerprint(seed);
    return () => {
      state = createHash("sha256").update(state).digest("hex");
      return parseInt(state.slice(0, 8), 16) / 0xffffffff;
    };
  })();

  for (let index = deck.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    [deck[index], deck[swapIndex]] = [deck[swapIndex]!, deck[index]!];
  }
  return deck;
};

const cardPoints = (rank: string) => {
  if (rank === "A") return 11;
  if (["K", "Q", "J"].includes(rank)) return 10;
  return parseInt(rank, 10);
};

const handValue = (cards: Array<{ rank: string }>) => {
  let total = cards.reduce((sum, card) => sum + cardPoints(card.rank), 0);
  let aces = cards.filter((card) => card.rank === "A").length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
};

const createBlackjackLobby = (wallet: TiktokWalletSnapshot): TiktokBlackjackLobbyResponse =>
  TiktokBlackjackLobbyResponseSchema.parse({
    storyDay: 1,
    runCount: 0,
    wallets: wallet,
    tables: BLACKJACK_TABLES.map((table) => ({
      ...table,
      canAfford: (wallet.runVault ?? 0) >= table.entryFee + table.minBuyIn,
    })),
    fatePasses: 0,
  });

const initializeBlackjackSession = (params: {
  sessionId: string;
  run: TiktokRunSnapshot;
  tableId: (typeof BLACKJACK_TABLES)[number]["id"];
  buyIn: number;
}) => {
  const table = BLACKJACK_TABLES.find((item) => item.id === params.tableId);
  if (!table) {
    throw notFoundError("Blackjack table not found.");
  }

  return {
    sessionId: params.sessionId,
    venuePhase: "seated",
    phase: "betting",
    selectedTableId: params.tableId,
    seatedTableId: params.tableId,
    pendingBuyIn: params.buyIn,
    railChips: params.buyIn,
    scratchTotal: params.run.scratchTotal - table.entryFee - params.buyIn,
    stagingBet: table.minBet,
    rexStake: params.run.rexStake,
    doubled: false,
    payoutMultiplier: 1,
    lastNetGain: 0,
    doubleOfferAvailable: false,
    fatePasses: 0,
    dealerSeatId: null,
    activeSeatId: "you",
    playerHand: [],
    dealerHand: [],
    npcSeats: Array.from({ length: table.npcCount }, (_value, index) => ({
      id: `npc-${index + 1}`,
      nameKey: `blackjackNpc${index + 1}`,
      portrait: `npc-${index + 1}.png`,
      bet: 0,
      done: false,
      netGain: 0,
      cards: [],
    })),
    roundResult: null,
    deck: [],
    currentBet: 0,
    railBeforeHand: params.buyIn,
    roundResolved: false,
  } satisfies InternalBlackjackSessionSnapshot;
};

const resolveBlackjackRound = (snapshot: InternalBlackjackSessionSnapshot) => {
  const playerValue = handValue(snapshot.playerHand);
  const dealerHand = snapshot.dealerHand.map((card) => ({
    ...card,
    faceDown: false,
  }));
  let nextDeck = [...snapshot.deck];
  while (handValue(dealerHand) < 17 && nextDeck.length > 0) {
    dealerHand.push({
      ...nextDeck.shift()!,
      faceDown: false,
    });
  }
  const dealerValue = handValue(dealerHand);
  let railChips = snapshot.railChips;
  let sfx = "house_win";
  let lineKey = "blackjackDealerWin";

  if (playerValue > 21) {
    sfx = "player_bust";
    lineKey = "blackjackPlayerBust";
  } else if (dealerValue > 21 || playerValue > dealerValue) {
    const winnings = Math.round(snapshot.currentBet * snapshot.payoutMultiplier);
    railChips += snapshot.currentBet + winnings;
    sfx = dealerValue > 21 ? "dealer_bust" : "player_win";
    lineKey = dealerValue > 21 ? "blackjackDealerBust" : "blackjackPlayerWin";
  } else if (playerValue === dealerValue) {
    railChips += snapshot.currentBet;
    sfx = "push";
    lineKey = "blackjackPush";
  }

  return {
    ...snapshot,
    deck: nextDeck,
    dealerHand,
    railChips,
    phase: "result" as const,
    lastNetGain: railChips - snapshot.railBeforeHand,
    doubleOfferAvailable: railChips - snapshot.railBeforeHand > 0,
    roundResolved: true,
    roundResult: {
      sfx,
      lineKey,
    },
  };
};

const loadRunByPublicId = async (tx: Tx, playerId: number, publicId: string) => {
  const [row] = await tx
    .select()
    .from(tiktokRuns)
    .where(
      and(
        eq(tiktokRuns.playerId, playerId),
        eq(tiktokRuns.publicId, publicId),
      ),
    )
    .limit(1);
  if (!row) {
    throw notFoundError("TikTok run not found.");
  }
  return row;
};

const loadScratchCardByPublicId = async (
  tx: Tx,
  playerId: number,
  publicId: string,
) => {
  const [row] = await tx
    .select()
    .from(tiktokScratchCards)
    .where(
      and(
        eq(tiktokScratchCards.playerId, playerId),
        eq(tiktokScratchCards.publicId, publicId),
      ),
    )
    .limit(1);
  if (!row) {
    throw notFoundError("TikTok scratch card not found.");
  }
  return row;
};

const loadSlotSpinByPublicId = async (tx: Tx, playerId: number, publicId: string) => {
  const [row] = await tx
    .select()
    .from(tiktokSlotSpins)
    .where(
      and(
        eq(tiktokSlotSpins.playerId, playerId),
        eq(tiktokSlotSpins.publicId, publicId),
      ),
    )
    .limit(1);
  if (!row) {
    throw notFoundError("TikTok slot spin not found.");
  }
  return row;
};

const loadBlackjackByPublicId = async (
  tx: Tx,
  playerId: number,
  publicId: string,
) => {
  const [row] = await tx
    .select()
    .from(tiktokBlackjackSessions)
    .where(
      and(
        eq(tiktokBlackjackSessions.playerId, playerId),
        eq(tiktokBlackjackSessions.publicId, publicId),
      ),
    )
    .limit(1);
  if (!row) {
    throw notFoundError("TikTok blackjack session not found.");
  }
  return row;
};

const syncRunVault = async (tx: Tx, playerId: number, runVault: number | null) => {
  await tx
    .update(tiktokWallets)
    .set({
      runVault,
      updatedAt: new Date(),
    })
    .where(eq(tiktokWallets.playerId, playerId));
};

export async function silentLoginTikTok(params: {
  payload: unknown;
  origin?: string | null;
  ip?: string | null;
  userAgent?: string | null;
}) {
  const parsed = parseSchema(TiktokSilentLoginRequestSchema, params.payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  assertAllowedOrigin(params.origin);
  assertClientKey(parsed.data.clientKey);
  const tokenBundle = await exchangeTikTokCodeForTokens(parsed.data.code);
  const profile = await fetchTikTokUserProfileIfAvailable({
    accessToken: tokenBundle.accessToken,
    scope: tokenBundle.scope,
  });

  const player = await db.transaction(async (tx) => {
    const [playerRow] = await tx
      .insert(tiktokPlayers)
      .values({
        openId: tokenBundle.openId,
        clientKey: parsed.data.clientKey ?? getConfig().tiktokClientKey.trim(),
        locale: normalizeLocale(parsed.data.locale),
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
        lastLoginAt: new Date(),
      })
      .onConflictDoUpdate({
        target: tiktokPlayers.openId,
        set: {
          clientKey:
            parsed.data.clientKey ?? getConfig().tiktokClientKey.trim(),
          locale: normalizeLocale(parsed.data.locale),
          displayName: profile.displayName,
          avatarUrl: profile.avatarUrl,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        },
      })
      .returning();

    if (!playerRow) {
      throw conflictError("Failed to upsert TikTok player.");
    }

    await ensurePlayerStateRows(tx, playerRow.id);
    await tx
      .insert(tiktokOauthTokens)
      .values({
        playerId: playerRow.id,
        accessTokenCiphertext: encryptTikTokOAuthToken(tokenBundle.accessToken),
        refreshTokenCiphertext: encryptTikTokOAuthToken(tokenBundle.refreshToken),
        accessTokenExpiresAt: tokenBundle.accessTokenExpiresAt,
        refreshTokenExpiresAt: tokenBundle.refreshTokenExpiresAt,
        tokenType: tokenBundle.tokenType,
        scope: tokenBundle.scope,
      })
      .onConflictDoUpdate({
        target: tiktokOauthTokens.playerId,
        set: {
          accessTokenCiphertext: encryptTikTokOAuthToken(tokenBundle.accessToken),
          refreshTokenCiphertext: encryptTikTokOAuthToken(tokenBundle.refreshToken),
          accessTokenExpiresAt: tokenBundle.accessTokenExpiresAt,
          refreshTokenExpiresAt: tokenBundle.refreshTokenExpiresAt,
          tokenType: tokenBundle.tokenType,
          scope: tokenBundle.scope,
          updatedAt: new Date(),
        },
      });

    return playerRow;
  });

  const session = await createTiktokSessionToken(
    {
      playerId: player.id,
      openId: player.openId,
    },
    {
      ip: params.ip,
      userAgent: params.userAgent,
    },
  );

  return buildHomeBootstrap({
    playerId: player.id,
    openId: player.openId,
    token: session.token,
    expiresAt: session.expiresAt,
  });
}

export async function getTikTokBootstrap(params: {
  player: TiktokSessionPayload;
  token?: string;
}) {
  await ensureFreshTikTokTokens(params.player.playerId);
  return buildHomeBootstrap({
    playerId: params.player.playerId,
    openId: params.player.openId,
    token: params.token,
  });
}

export async function createTikTokRun(playerId: number, payload: unknown) {
  const parsed = parseSchema(TiktokCreateRunRequestSchema, payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return db.transaction(async (tx) => {
    const storyRow = await loadStoryStateRow(tx, playerId);
    if (storyRow.activeContextKind === "run" && storyRow.activeRunId) {
      const [existingRun] = await tx
        .select()
        .from(tiktokRuns)
        .where(eq(tiktokRuns.id, storyRow.activeRunId))
        .limit(1);
      if (existingRun && !existingRun.closedAt) {
        const activeBuffs = await loadPendingBuffRows(tx, playerId);
        return parseRunRow(existingRun, activeBuffs);
      }
    }

    const activeBuffs = await loadPendingBuffRows(tx, playerId);
    const run = createInitialRun({
      runCount: storyRow.runCount + 1,
      storyDay: storyRow.storyDay,
      pendingBuffs: activeBuffs,
    });
    const [created] = await tx
      .insert(tiktokRuns)
      .values({
        publicId: `tt-run-${randomUUID()}`,
        playerId,
        stage: run.stage,
        runCountSnapshot: run.runCount,
        storyDaySnapshot: run.storyDay,
        scratchTotal: run.scratchTotal,
        rexStake: run.rexStake,
        lastEnding: run.lastEnding,
        bossLoan: run.bossLoan,
        ticket: run.ticket,
      })
      .returning();
    if (!created) {
      throw conflictError("Failed to create TikTok run.");
    }

    await tx
      .update(tiktokStoryState)
      .set({
        runCount: run.runCount,
        activeContextKind: "run",
        activeRunId: created.id,
        activeScratchCardId: null,
        activeSlotSpinId: null,
        activeOffBooksRunId: null,
        activeBlackjackSessionId: null,
        updatedAt: new Date(),
      })
      .where(eq(tiktokStoryState.playerId, playerId));
    await syncRunVault(tx, playerId, run.scratchTotal);
    return parseRunRow(created, activeBuffs);
  });
}

export async function revealTikTokRunOpening(playerId: number, runId: string) {
  return db.transaction(async (tx) => {
    const activeBuffs = await loadPendingBuffRows(tx, playerId);
    const row = await loadRunByPublicId(tx, playerId, runId);
    const run = parseInternalRunRow(row, activeBuffs);
    if (run.stage !== "ticket") {
      return parseRunRow(row, activeBuffs);
    }
    const revealed = applyOpeningReveal(run);
    const resolvedLoan = resolveBossLoan(revealed.scratchTotal, revealed.bossLoan);
    const [updated] = await tx
      .update(tiktokRuns)
      .set({
        stage: revealed.stage,
        scratchTotal: resolvedLoan.balance,
        rexStake: revealed.rexStake,
        bossLoan: resolvedLoan.loan,
        ticket: revealed.ticket,
        updatedAt: new Date(),
      })
      .where(eq(tiktokRuns.id, row.id))
      .returning();
    await syncRunVault(tx, playerId, resolvedLoan.balance);
    return parseRunRow(updated ?? row, activeBuffs);
  });
}

export async function continueTikTokRun(playerId: number, runId: string) {
  return db.transaction(async (tx) => {
    const activeBuffs = await loadPendingBuffRows(tx, playerId);
    const row = await loadRunByPublicId(tx, playerId, runId);
    const run = parseInternalRunRow(row, activeBuffs);
    if (run.stage !== "decision") {
      return parseRunRow(row, activeBuffs);
    }
    const [updated] = await tx
      .update(tiktokRuns)
      .set({
        stage: "ticket-final",
        updatedAt: new Date(),
      })
      .where(eq(tiktokRuns.id, row.id))
      .returning();
    return parseRunRow(updated ?? row, activeBuffs);
  });
}

export async function finalRevealTikTokRun(
  playerId: number,
  runId: string,
  payload: unknown,
) {
  const parsed = parseSchema(TiktokFinalRevealRequestSchema, payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return db.transaction(async (tx) => {
    const activeBuffs = await loadPendingBuffRows(tx, playerId);
    const row = await loadRunByPublicId(tx, playerId, runId);
    const run = parseInternalRunRow(row, activeBuffs);
    if (run.stage !== "ticket-final") {
      return parseRunRow(row, activeBuffs);
    }

    const luckyBuff = activeBuffs.find((buff) => buff.kind === "lucky_chip");
    const scratchDoubleBuff = activeBuffs.find(
      (buff) => buff.kind === "scratch_double",
    );
    const revealed = applyFinalReveal(run);
    const resolvedLoan = resolveBossLoan(revealed.scratchTotal, revealed.bossLoan);

    if (luckyBuff) {
      await consumePendingBuff(tx, playerId, "lucky_chip");
    }
    if (scratchDoubleBuff && revealed.stage === "ticket-win") {
      await consumePendingBuff(tx, playerId, "scratch_double");
    }

    const nextBuffs = await loadPendingBuffRows(tx, playerId);
    const [updated] = await tx
      .update(tiktokRuns)
      .set({
        stage: revealed.stage,
        scratchTotal: resolvedLoan.balance,
        rexStake: revealed.rexStake,
        lastEnding: revealed.lastEnding,
        bossLoan: resolvedLoan.loan,
        ticket: revealed.ticket,
        updatedAt: new Date(),
      })
      .where(eq(tiktokRuns.id, row.id))
      .returning();
    await syncRunVault(tx, playerId, resolvedLoan.balance);
    return parseRunRow(updated ?? row, nextBuffs);
  });
}

export async function cashOutTikTokRun(playerId: number, runId: string) {
  return db.transaction(async (tx) => {
    const activeBuffs = await loadPendingBuffRows(tx, playerId);
    const row = await loadRunByPublicId(tx, playerId, runId);
    const run = parseInternalRunRow(row, activeBuffs);
    if (run.stage !== "decision" && run.stage !== "ticket-win") {
      return parseRunRow(row, activeBuffs);
    }
    const [updated] = await tx
      .update(tiktokRuns)
      .set({
        stage: "walk-away",
        lastEnding: "lastEndingWalkAwayMoney",
        updatedAt: new Date(),
      })
      .where(eq(tiktokRuns.id, row.id))
      .returning();
    return parseRunRow(updated ?? row, activeBuffs);
  });
}

export async function applyTikTokRunLoan(
  playerId: number,
  runId: string,
  payload: unknown,
) {
  const parsed = parseSchema(TiktokRunLoanRequestSchema, payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return db.transaction(async (tx) => {
    const activeBuffs = await loadPendingBuffRows(tx, playerId);
    const row = await loadRunByPublicId(tx, playerId, runId);
    const run = parseInternalRunRow(row, activeBuffs);
    const loan = takeBossLoan(run.bossLoan, parsed.data.amount);
    if (!loan) {
      throw conflictError("Boss loan is not available.");
    }
    const nextTotal = run.scratchTotal + loan.amount;
    const [updated] = await tx
      .update(tiktokRuns)
      .set({
        scratchTotal: nextTotal,
        bossLoan: loan,
        updatedAt: new Date(),
      })
      .where(eq(tiktokRuns.id, row.id))
      .returning();
    await syncRunVault(tx, playerId, nextTotal);
    return parseRunRow(updated ?? row, activeBuffs);
  });
}

export async function closeTikTokRunDay(
  playerId: number,
  runId: string,
  payload: unknown,
) {
  const parsed = parseSchema(TiktokRunCloseDayRequestSchema, payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return db.transaction(async (tx) => {
    const row = await loadRunByPublicId(tx, playerId, runId);
    const activeBuffs = await loadPendingBuffRows(tx, playerId);
    const run = parseInternalRunRow(row, activeBuffs);
    if (
      parsed.data.sourceStage !== "blackjack-exit" &&
      run.stage !== parsed.data.sourceStage
    ) {
      throw conflictError("Run is not in the requested close-day state.");
    }

    const resolvedLoan = resolveBossLoan(run.scratchTotal, run.bossLoan, true);
    const wallet = await loadWalletRow(tx, playerId);
    const story = await loadStoryStateRow(tx, playerId);
    const nextLandingCash = wallet.landingCash + resolvedLoan.balance;
    const nextStoryDay = story.storyDay + 1;
    const nextBestTake = Math.max(story.bestTake, resolvedLoan.balance);
    await tx
      .update(tiktokRuns)
      .set({
        closedAt: new Date(),
        scratchTotal: resolvedLoan.balance,
        bossLoan: null,
        updatedAt: new Date(),
      })
      .where(eq(tiktokRuns.id, row.id));
    await tx
      .update(tiktokWallets)
      .set({
        landingCash: nextLandingCash,
        runVault: null,
        updatedAt: new Date(),
      })
      .where(eq(tiktokWallets.playerId, playerId));
    await tx.insert(tiktokStoryJournal).values({
      playerId,
      endedDay: story.storyDay,
    });
    await tx
      .update(tiktokStoryState)
      .set({
        bestTake: nextBestTake,
        lastEnding: run.lastEnding ?? story.lastEnding,
        storyDay: nextStoryDay,
        activeContextKind: "home",
        activeRunId: null,
        activeScratchCardId: null,
        activeSlotSpinId: null,
        activeOffBooksRunId: null,
        activeBlackjackSessionId: null,
        updatedAt: new Date(),
      })
      .where(eq(tiktokStoryState.playerId, playerId));
    await replacePendingNotifications(tx, playerId, nextStoryDay);
    await loadOrCreateMarketRotation(tx, playerId, nextStoryDay);
    return buildHomeBootstrapTx({
      tx,
      playerId,
      openId: String((await tx
        .select({ openId: tiktokPlayers.openId })
        .from(tiktokPlayers)
        .where(eq(tiktokPlayers.id, playerId))
        .limit(1))[0]?.openId ?? ""),
    });
  });
}

export async function getTikTokMarketDaily(playerId: number) {
  return db.transaction(async (tx) => {
    const story = await loadStoryStateRow(tx, playerId);
    return buildMarketSnapshot(tx, playerId, story.storyDay);
  });
}

export async function purchaseTikTokMarketDeal(
  playerId: number,
  dealId: string,
) {
  return db.transaction(async (tx) => {
    const story = await loadStoryStateRow(tx, playerId);
    const walletRow = await loadWalletRow(tx, playerId);
    const market = await buildMarketSnapshot(tx, playerId, story.storyDay);
    const deal = market.deals.find((item) => item.id === dealId);
    if (!deal) {
      throw notFoundError("TikTok market deal not found.");
    }
    if (deal.taken) {
      throw conflictError("TikTok market deal has already been taken.");
    }
    if (walletRow.landingCash < deal.cost) {
      throw conflictError("Insufficient landing cash.");
    }

    let nextLandingCash = walletRow.landingCash - deal.cost;
    let lastResult = null as TiktokMarketSnapshot["lastResult"];
    if (deal.id === "double_token") {
      await tx.insert(tiktokPendingBuffs).values({
        publicId: buildBuffId(story.storyDay, "scratch_double"),
        playerId,
        kind: "scratch_double",
        consumesOn: "scratch",
        sourceDealId: "double_token",
      });
      lastResult = {
        dealId: deal.id,
        balance: nextLandingCash,
        netDelta: -deal.cost,
        headline: "Pocketed.",
        detail: "Next scratch payout doubles once.",
        npcLine: "Double it once, then act normal.",
      };
    } else if (deal.id === "high_roller") {
      await tx.insert(tiktokPendingBuffs).values({
        publicId: buildBuffId(story.storyDay, "rex_x3"),
        playerId,
        kind: "rex_x3",
        consumesOn: "rex",
        sourceDealId: "high_roller",
      });
      lastResult = {
        dealId: deal.id,
        balance: nextLandingCash,
        netDelta: -deal.cost,
        headline: "Pocketed.",
        detail: "Next Rex deal pays at x3 once.",
        npcLine: "Rex will smell this from across the room.",
      };
    } else if (deal.id === "lucky_chip") {
      await tx.insert(tiktokPendingBuffs).values({
        publicId: buildBuffId(story.storyDay, "lucky_chip"),
        playerId,
        kind: "lucky_chip",
        consumesOn: "scratch",
        sourceDealId: "lucky_chip",
      });
      lastResult = {
        dealId: deal.id,
        balance: nextLandingCash,
        netDelta: -deal.cost,
        headline: "Pocketed.",
        detail: "Next final scratch leans away from bust once.",
        npcLine: "Warm little liar. Maybe tonight it means something.",
      };
    } else if (deal.id === "cheap_chips") {
      const credit = Math.random() < 0.7 ? 100 : 0;
      nextLandingCash += credit;
      lastResult = {
        dealId: deal.id,
        balance: nextLandingCash,
        netDelta: -deal.cost + credit,
        headline: credit > 0 ? "Paid out." : "Came up empty.",
        detail:
          credit > 0
            ? "Street stack hit. +$100 landed clean."
            : "Cheap stack crumbled in your hand.",
        npcLine: credit > 0 ? "See? Plastic still talks." : "Cheap for a reason.",
      };
    } else if (deal.id === "mystery_ticket") {
      let credit = 0;
      for (let index = 0; index < 5; index += 1) {
        credit += Math.random() < 0.55 ? 0 : Math.random() < 0.9 ? 4 + Math.floor(Math.random() * 5) : 12 + Math.floor(Math.random() * 9);
      }
      nextLandingCash += credit;
      lastResult = {
        dealId: deal.id,
        balance: nextLandingCash,
        netDelta: -deal.cost + credit,
        headline: credit > 0 ? "Paid out." : "Came up empty.",
        detail:
          credit > 0
            ? `Five minis spit back $${credit}.`
            : "Five minis. Five insults. No payout.",
        npcLine: "Five scratches, one breath. Count later.",
      };
    } else if (deal.id === "fake_chip") {
      const credit = Math.random() < 0.05 ? 200 : 0;
      nextLandingCash += credit;
      lastResult = {
        dealId: deal.id,
        balance: nextLandingCash,
        netDelta: -deal.cost + credit,
        headline: credit > 0 ? "Paid out." : "Came up empty.",
        detail:
          credit > 0
            ? "Counterfeit sang. +$200 before anyone looked twice."
            : "Painted trash. No one blinked.",
        npcLine:
          credit > 0
            ? "Counterfeit just bought you a grin."
            : "Fake is fake until it isn't. Tonight it is.",
      };
    } else {
      lastResult = {
        dealId: deal.id,
        balance: nextLandingCash,
        netDelta: -deal.cost,
        headline: "You bought junk.",
        detail: "Smells like the dock. Does nothing else.",
        npcLine: "Smells like the dock.",
      };
    }

    const updatedMarket = {
      storyDay: market.storyDay,
      deals: market.deals.map((item) =>
        item.id === deal.id ? { ...item, taken: true } : item,
      ),
      takenDealIds: [...market.takenDealIds, deal.id as TiktokMarketDealId],
      lastResult,
    };

    await tx
      .update(tiktokWallets)
      .set({
        landingCash: nextLandingCash,
        updatedAt: new Date(),
      })
      .where(eq(tiktokWallets.playerId, playerId));
    await tx
      .update(tiktokMarketRotations)
      .set({
        deals: updatedMarket.deals,
        takenDealIds: updatedMarket.takenDealIds,
        lastResult: updatedMarket.lastResult,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(tiktokMarketRotations.playerId, playerId),
          eq(tiktokMarketRotations.storyDay, story.storyDay),
        ),
      );
    const pendingBuffs = await loadPendingBuffRows(tx, playerId);
    const response = TiktokMarketPurchaseResponseSchema.parse({
      wallets: parseWalletSnapshot(await loadWalletRow(tx, playerId)),
      market: updatedMarket,
      pendingBuffs,
    });
    return response;
  });
}

export async function purchaseTikTokScratchCard(
  playerId: number,
  payload: unknown,
) {
  const parsed = parseSchema(TiktokScratchCardPurchaseRequestSchema, payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return db.transaction(async (tx) => {
    const wallet = await loadWalletRow(tx, playerId);
    const price = getScratchSkuPrice(parsed.data.sku);
    if (wallet.scratchCardCoins < price) {
      throw conflictError("Insufficient scratch-card coins.");
    }

    const cardId = `tt-card-${randomUUID()}`;
    const result = rollScratchOutcome(parsed.data.sku, cardId);
    const panelSymbols = createScratchPattern(result, cardId);
    const [created] = await tx
      .insert(tiktokScratchCards)
      .values({
        publicId: cardId,
        playerId,
        phase: "card_ready",
        sku: parsed.data.sku,
        panelSymbols,
        result,
        basePayout: result.payoutCoins,
      })
      .returning();
    await tx
      .update(tiktokWallets)
      .set({
        scratchCardCoins: wallet.scratchCardCoins - price,
        updatedAt: new Date(),
      })
      .where(eq(tiktokWallets.playerId, playerId));
    await tx
      .update(tiktokStoryState)
      .set({
        activeContextKind: "scratch_card",
        activeScratchCardId: created.id,
        updatedAt: new Date(),
      })
      .where(eq(tiktokStoryState.playerId, playerId));
    return TiktokScratchCardPurchaseResponseSchema.parse({
      scratchCard: await buildScratchCardSnapshotFromRows(
        tx,
        playerId,
        parseWalletSnapshot(await loadWalletRow(tx, playerId)),
        created,
      ),
    });
  });
}

export async function revealTikTokScratchCard(
  playerId: number,
  cardId: string,
  payload: unknown,
) {
  const parsed = parseSchema(TiktokScratchCardRevealRequestSchema, payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return db.transaction(async (tx) => {
    const row = await loadScratchCardByPublicId(tx, playerId, cardId);
    const [updated] = await tx
      .update(tiktokScratchCards)
      .set({
        phase: "result",
        scratchRatio: String(parsed.data.scratchRatio ?? 1),
        updatedAt: new Date(),
      })
      .where(eq(tiktokScratchCards.id, row.id))
      .returning();
    const wallet = parseWalletSnapshot(await loadWalletRow(tx, playerId));
    return TiktokScratchCardRevealResponseSchema.parse({
      scratchCard: await buildScratchCardSnapshotFromRows(
        tx,
        playerId,
        wallet,
        updated ?? row,
      ),
      rewardPreview: {
        basePayout: row.basePayout,
      },
    });
  });
}

export async function settleTikTokScratchCard(params: {
  playerId: number;
  cardId: string;
  payload: unknown;
  idempotencyKey?: string | null;
}) {
  const parsed = parseSchema(TiktokScratchCardSettleRequestSchema, params.payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return withIdempotency<TiktokScratchCardSettleResponse>({
    playerId: params.playerId,
    routeKey: `scratch-card-settle:${params.cardId}`,
    idempotencyKey: params.idempotencyKey,
    payload: parsed.data,
    run: () =>
      db.transaction(async (tx) => {
        const row = await loadScratchCardByPublicId(tx, params.playerId, params.cardId);
        const wallet = await loadWalletRow(tx, params.playerId);
        const story = await loadStoryStateRow(tx, params.playerId);
        const hub = parseHubEngagement(story.hubEngagement);
        const basePayout = row.basePayout;
        const finalPayout = row.finalPayout > 0 ? row.finalPayout : basePayout;

        if (!row.settledAt) {
          if ((row.result as { kind?: string } | null)?.kind === "bonus") {
            hub.freeSlotSpins += 1;
          }
          hub.lastOutcome = {
            result: finalPayout > 0 ? "win" : "lose",
            reward: finalPayout,
            npcLine:
              finalPayout > 0 ? "Foil paid back." : "Foil burned out cold.",
          };
          await tx
            .update(tiktokScratchCards)
            .set({
              finalPayout,
              settledAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(tiktokScratchCards.id, row.id));
          await tx
            .update(tiktokWallets)
            .set({
              scratchCardCoins: wallet.scratchCardCoins + finalPayout,
              updatedAt: new Date(),
            })
            .where(eq(tiktokWallets.playerId, params.playerId));
          await tx
            .update(tiktokStoryState)
            .set({
              hubEngagement: hub,
              activeContextKind: "home",
              activeScratchCardId: null,
              updatedAt: new Date(),
            })
            .where(eq(tiktokStoryState.playerId, params.playerId));
        }

        const nextWallet = parseWalletSnapshot(await loadWalletRow(tx, params.playerId));
        return TiktokScratchCardSettleResponseSchema.parse({
          scratchCard: await buildScratchCardSnapshotFromRows(
            tx,
            params.playerId,
            nextWallet,
            null,
          ),
          hubEngagement: parseHubEngagement(
            (await loadStoryStateRow(tx, params.playerId)).hubEngagement,
          ),
          reward: {
            basePayout,
            finalPayout,
          },
        });
      }),
  });
}

export async function startTikTokSlotSpin(
  playerId: number,
  payload: unknown,
) {
  const parsed = parseSchema(TiktokSlotSpinStartRequestSchema, payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return db.transaction(async (tx) => {
    const wallet = await loadWalletRow(tx, playerId);
    const story = await loadStoryStateRow(tx, playerId);
    const hub = parseHubEngagement(story.hubEngagement);
    const bet = clampSlotBet(parsed.data.bet, wallet.slotCoins);
    const useFreeSpin = hub.freeSlotSpins > 0;
    if (!useFreeSpin && wallet.slotCoins < bet) {
      throw conflictError("Insufficient slot coins.");
    }

    const spinId = `tt-spin-${randomUUID()}`;
    const lockedSymbols = rollSlotSymbols(spinId);
    const lockedTier = evaluateSlotTier(lockedSymbols);
    const pendingPayoutCoins = payoutForSlotTier(lockedTier, bet);
    const [created] = await tx
      .insert(tiktokSlotSpins)
      .values({
        publicId: spinId,
        playerId,
        phase: "result",
        bet,
        committedBet: bet,
        lockedSymbols,
        lockedTier,
        pendingPayoutCoins,
        usedFreeSpin: useFreeSpin,
      })
      .returning();

    if (useFreeSpin) {
      hub.freeSlotSpins -= 1;
      await tx
        .update(tiktokStoryState)
        .set({
          hubEngagement: hub,
          updatedAt: new Date(),
        })
        .where(eq(tiktokStoryState.playerId, playerId));
    } else {
      await tx
        .update(tiktokWallets)
        .set({
          slotCoins: wallet.slotCoins - bet,
          updatedAt: new Date(),
        })
        .where(eq(tiktokWallets.playerId, playerId));
    }
    await tx
      .update(tiktokStoryState)
      .set({
        activeContextKind: "slot",
        activeSlotSpinId: created.id,
        updatedAt: new Date(),
      })
      .where(eq(tiktokStoryState.playerId, playerId));

    const nextWallet = parseWalletSnapshot(await loadWalletRow(tx, playerId));
    const snapshot = await buildSlotSnapshotFromRows(tx, playerId, nextWallet, created);
    return TiktokSlotSpinStartResponseSchema.parse({
      slot: {
        ...snapshot,
        spinId,
        committedBet: bet,
        lockedSymbols,
        lockedTier,
        pendingPayoutCoins,
        usedFreeSpin: useFreeSpin,
      },
    });
  });
}

export async function settleTikTokSlotSpin(params: {
  playerId: number;
  spinId: string;
  idempotencyKey?: string | null;
}) {
  return withIdempotency<TiktokSlotSpinSettleResponse>({
    playerId: params.playerId,
    routeKey: `slot-settle:${params.spinId}`,
    idempotencyKey: params.idempotencyKey,
    payload: { spinId: params.spinId },
    run: () =>
      db.transaction(async (tx) => {
        const row = await loadSlotSpinByPublicId(tx, params.playerId, params.spinId);
        const wallet = await loadWalletRow(tx, params.playerId);
        const story = await loadStoryStateRow(tx, params.playerId);
        const hub = parseHubEngagement(story.hubEngagement);
        const basePayout = row.pendingPayoutCoins;
        const finalPayout = row.finalPayoutCoins > 0 ? row.finalPayoutCoins : basePayout;

        if (!row.settledAt) {
          if (row.lockedTier === "jackpot") {
            hub.blackjackDoubleTokens += 1;
            hub.highMultiplierTickets += 1;
          }
          hub.lastOutcome = {
            result:
              row.lockedTier === "jackpot"
                ? "jackpot"
                : finalPayout > 0
                  ? "win"
                  : "lose",
            reward: finalPayout,
            npcLine:
              finalPayout > 0 ? "Reels coughed up coins." : "The reels laughed and moved on.",
          };
          await tx
            .update(tiktokSlotSpins)
            .set({
              phase: "next_spin",
              finalPayoutCoins: finalPayout,
              settledAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(tiktokSlotSpins.id, row.id));
          await tx
            .update(tiktokWallets)
            .set({
              slotCoins: wallet.slotCoins + finalPayout,
              updatedAt: new Date(),
            })
            .where(eq(tiktokWallets.playerId, params.playerId));
          await tx
            .update(tiktokStoryState)
            .set({
              hubEngagement: hub,
              activeContextKind: "home",
              activeSlotSpinId: null,
              updatedAt: new Date(),
            })
            .where(eq(tiktokStoryState.playerId, params.playerId));
        }

        const nextWallet = parseWalletSnapshot(await loadWalletRow(tx, params.playerId));
        return TiktokSlotSpinSettleResponseSchema.parse({
          slot: await buildSlotSnapshotFromRows(tx, params.playerId, nextWallet, null),
          hubEngagement: parseHubEngagement(
            (await loadStoryStateRow(tx, params.playerId)).hubEngagement,
          ),
          reward: {
            basePayout,
            finalPayout,
          },
        });
      }),
  });
}

export async function getTikTokOffBooksBoard(playerId: number) {
  return db.transaction(async (tx) => {
    const story = await loadStoryStateRow(tx, playerId);
    const existing = await activeOffBooksRowForStory(tx, story);
    if (existing) {
      return buildOffBooksSnapshotFromRow(existing, story.storyDay);
    }

    const [created] = await tx
      .insert(tiktokOffBooksRuns)
      .values({
        publicId: `tt-off-books-${randomUUID()}`,
        playerId,
        phase: "board",
        heat: "0",
        jobs: createOffBooksBoard(story.storyDay, 0),
        psych: defaultOffBooksPsych(),
      })
      .returning();
    await tx
      .update(tiktokStoryState)
      .set({
        activeContextKind: "off_books",
        activeOffBooksRunId: created.id,
        updatedAt: new Date(),
      })
      .where(eq(tiktokStoryState.playerId, playerId));
    return buildOffBooksSnapshotFromRow(created, story.storyDay);
  });
}

export async function refreshTikTokOffBooksBoard(playerId: number) {
  return db.transaction(async (tx) => {
    const story = await loadStoryStateRow(tx, playerId);
    const existing = await activeOffBooksRowForStory(tx, story);
    if (!existing) {
      return getTikTokOffBooksBoard(playerId);
    }
    const nextJobs = createOffBooksBoard(
      story.storyDay,
      parseNumber(existing.heat, 0),
    );
    const [updated] = await tx
      .update(tiktokOffBooksRuns)
      .set({
        phase: "board",
        selectedId: null,
        jobs: nextJobs,
        currentJob: null,
        updatedAt: new Date(),
      })
      .where(eq(tiktokOffBooksRuns.id, existing.id))
      .returning();
    return buildOffBooksSnapshotFromRow(updated ?? existing, story.storyDay);
  });
}

export async function runTikTokOffBooksJob(
  playerId: number,
  jobId: string,
  payload: unknown,
) {
  const parsed = parseSchema(TiktokOffBooksRunRequestSchema, payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return db.transaction(async (tx) => {
    const story = await loadStoryStateRow(tx, playerId);
    const wallet = await loadWalletRow(tx, playerId);
    const row = await activeOffBooksRowForStory(tx, story);
    if (!row) {
      throw conflictError("No active off-books board.");
    }
    const snapshot = buildOffBooksSnapshotFromRow(row, story.storyDay);
    const psych =
      typeof row.psych === "object" && row.psych !== null
        ? (row.psych as ReturnType<typeof defaultOffBooksPsych>)
        : defaultOffBooksPsych();
    const job = snapshot.jobs.find((item) => item.id === jobId);
    if (!job) {
      throw notFoundError("Off-books job not found.");
    }
    const toolCost = parsed.data.toolId
      ? OFF_BOOKS_TOOLS[parsed.data.toolId].cost
      : 0;
    if (wallet.landingCash < toolCost) {
      throw conflictError("Insufficient landing cash.");
    }
    const result = runOffBooksJob(job, psych, parsed.data.toolId);
    const nextBalance =
      wallet.landingCash - result.toolCost + result.reward - result.penaltyCharged;
    const lastSettlement = {
      result: result.result,
      reward: result.reward,
      penaltyCharged: result.penaltyCharged,
      newBalance: nextBalance,
      toolId: parsed.data.toolId,
    };
    const [updated] = await tx
      .update(tiktokOffBooksRuns)
      .set({
        phase: "settled",
        selectedId: job.id,
        currentJob: job,
        lastSettlement,
        psych: result.nextPsych,
        updatedAt: new Date(),
      })
      .where(eq(tiktokOffBooksRuns.id, row.id))
      .returning();
    await tx
      .update(tiktokWallets)
      .set({
        landingCash: nextBalance,
        updatedAt: new Date(),
      })
      .where(eq(tiktokWallets.playerId, playerId));
    return TiktokOffBooksRunResponseSchema.parse({
      offBooks: buildOffBooksSnapshotFromRow(updated ?? row, story.storyDay),
      wallets: parseWalletSnapshot(await loadWalletRow(tx, playerId)),
    });
  });
}

export async function scoreTikTokSpillJobRound(params: {
  playerId: number;
  payload: unknown;
  idempotencyKey?: string | null;
}) {
  const parsed = parseSchema(TiktokSpillJobRoundRequestSchema, params.payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return withIdempotency({
    playerId: params.playerId,
    routeKey: "tiktok:spill:round:settle",
    idempotencyKey: params.idempotencyKey,
    payload: parsed.data,
    run: () =>
      db.transaction(async (tx) => {
        const story = await loadStoryStateRow(tx, params.playerId);
        const runRow = await activeRunRowForStory(tx, story);
        if (!runRow) {
          throw conflictError("No active run for spill-job settlement.");
        }
        const pendingBuffs = await loadPendingBuffRows(tx, params.playerId);
        const run = parseInternalRunRow(runRow, pendingBuffs);
        const scored = scoreSpillJobRound({
          overflow: parsed.data.metrics.overflow,
          fillRatio: parsed.data.metrics.fillRatio,
          accuracyRatio: parsed.data.metrics.accuracyRatio,
        });
        const nextRunTotal = run.scratchTotal + scored.finalReward;
        const resolvedLoan = resolveBossLoan(nextRunTotal, run.bossLoan);
        await tx.insert(tiktokSpillRounds).values({
          playerId: params.playerId,
          metrics: parsed.data.metrics,
          result: scored.result,
          multiplier: String(scored.multiplier),
          baseReward: 20,
          finalReward: scored.finalReward,
        });
        await tx
          .update(tiktokRuns)
          .set({
            scratchTotal: resolvedLoan.balance,
            bossLoan: resolvedLoan.loan,
            updatedAt: new Date(),
          })
          .where(eq(tiktokRuns.id, runRow.id));
        await syncRunVault(tx, params.playerId, resolvedLoan.balance);
        return TiktokSpillJobRoundResponseSchema.parse({
          result: scored.result,
          multiplier: scored.multiplier,
          finalReward: scored.finalReward,
          wallets: parseWalletSnapshot(await loadWalletRow(tx, params.playerId)),
          bossLoan: resolvedLoan.loan,
        });
      }),
  });
}

export async function enterTikTokBlackjack(playerId: number, payload: unknown) {
  const parsed = parseSchema(TiktokBlackjackEnterRequestSchema, payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return db.transaction(async (tx) => {
    const story = await loadStoryStateRow(tx, playerId);
    const runRow = await activeRunRowForStory(tx, story);
    const wallet = parseWalletSnapshot(await loadWalletRow(tx, playerId));
    const lobby = createBlackjackLobby({
      ...wallet,
      runVault: runRow?.scratchTotal ?? wallet.runVault,
    });
    return {
      ...lobby,
      storyDay: story.storyDay,
      runCount: story.runCount,
    };
  });
}

export async function createTikTokBlackjackSession(
  playerId: number,
  payload: unknown,
) {
  const parsed = parseSchema(TiktokBlackjackCreateSessionRequestSchema, payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return db.transaction(async (tx) => {
    const story = await loadStoryStateRow(tx, playerId);
    const runRow = await activeRunRowForStory(tx, story);
    if (!runRow) {
      throw conflictError("An active run is required before entering blackjack.");
    }
    const activeBuffs = await loadPendingBuffRows(tx, playerId);
    const run = parseInternalRunRow(runRow, activeBuffs);
    const sessionId = `tt-bj-${randomUUID()}`;
    const snapshot = initializeBlackjackSession({
      sessionId,
      run,
      tableId: parsed.data.tableId,
      buyIn: parsed.data.buyIn,
    });
    if (snapshot.scratchTotal < 0) {
      throw conflictError("Insufficient run vault for table entry.");
    }
    const [created] = await tx
      .insert(tiktokBlackjackSessions)
      .values({
        publicId: sessionId,
        playerId,
        status: "active",
        venuePhase: snapshot.venuePhase,
        phase: snapshot.phase,
        sessionSnapshot: snapshot,
      })
      .returning();
    await tx
      .update(tiktokRuns)
      .set({
        scratchTotal: snapshot.scratchTotal,
        updatedAt: new Date(),
      })
      .where(eq(tiktokRuns.id, runRow.id));
    await syncRunVault(tx, playerId, snapshot.scratchTotal);
    await tx
      .update(tiktokStoryState)
      .set({
        activeContextKind: "blackjack",
        activeBlackjackSessionId: created.id,
        updatedAt: new Date(),
      })
      .where(eq(tiktokStoryState.playerId, playerId));
    return toBlackjackPublicSnapshot(snapshot);
  });
}

export async function dealTikTokBlackjack(
  playerId: number,
  sessionId: string,
  payload: unknown,
) {
  const parsed = parseSchema(TiktokBlackjackDealRequestSchema, payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return db.transaction(async (tx) => {
    const row = await loadBlackjackByPublicId(tx, playerId, sessionId);
    const snapshot = parseBlackjackSessionSnapshot(row.sessionSnapshot);
    const table = BLACKJACK_TABLES.find((item) => item.id === snapshot.seatedTableId);
    if (!table) {
      throw conflictError("Blackjack table state is invalid.");
    }
    const bet = clampSlotBet(parsed.data.bet, snapshot.railChips);
    if (bet < table.minBet || bet > table.maxBet || snapshot.railChips < bet) {
      throw conflictError("Invalid blackjack bet.");
    }

    const deck = shuffleCards(`${sessionId}:${Date.now()}`);
    const playerHand = [deck.shift()!, deck.shift()!];
    const dealerHand = [deck.shift()!, { ...deck.shift()!, faceDown: true }];
    let next: InternalBlackjackSessionSnapshot = {
      ...snapshot,
      deck,
      currentBet: bet,
      railBeforeHand: snapshot.railChips,
      railChips: snapshot.railChips - bet,
      stagingBet: bet,
      phase: "player" as const,
      playerHand,
      dealerHand,
      doubled: false,
      roundResolved: false,
      roundResult: null,
    };
    if (handValue(playerHand) === 21) {
      next = resolveBlackjackRound(next);
    }
    await tx
      .update(tiktokBlackjackSessions)
      .set({
        phase: next.phase,
        sessionSnapshot: next,
        updatedAt: new Date(),
      })
      .where(eq(tiktokBlackjackSessions.id, row.id));
    return toBlackjackPublicSnapshot(next);
  });
}

export async function actOnTikTokBlackjack(
  playerId: number,
  sessionId: string,
  payload: unknown,
) {
  const parsed = parseSchema(TiktokBlackjackActionRequestSchema, payload);
  if (!parsed.isValid) {
    throw badRequestError("Invalid request.");
  }

  return db.transaction(async (tx) => {
    const row = await loadBlackjackByPublicId(tx, playerId, sessionId);
    let snapshot = parseBlackjackSessionSnapshot(row.sessionSnapshot);
    if (snapshot.phase !== "player" && snapshot.phase !== "player_turns") {
      return toBlackjackPublicSnapshot(snapshot);
    }
    if (parsed.data.action === "hit") {
      const nextCard = snapshot.deck.shift();
      if (!nextCard) {
        throw conflictError("Blackjack deck is empty.");
      }
      snapshot.playerHand = [...snapshot.playerHand, nextCard];
      if (handValue(snapshot.playerHand) >= 21) {
        snapshot = resolveBlackjackRound(snapshot);
      }
    } else if (parsed.data.action === "double") {
      if (snapshot.railChips < snapshot.currentBet) {
        throw conflictError("Insufficient chips to double.");
      }
      snapshot.railChips -= snapshot.currentBet;
      snapshot.currentBet *= 2;
      snapshot.doubled = true;
      const nextCard = snapshot.deck.shift();
      if (!nextCard) {
        throw conflictError("Blackjack deck is empty.");
      }
      snapshot.playerHand = [...snapshot.playerHand, nextCard];
      snapshot = resolveBlackjackRound(snapshot);
    } else {
      snapshot = resolveBlackjackRound(snapshot);
    }
    await tx
      .update(tiktokBlackjackSessions)
      .set({
        phase: snapshot.phase,
        sessionSnapshot: snapshot,
        updatedAt: new Date(),
      })
      .where(eq(tiktokBlackjackSessions.id, row.id));
    return toBlackjackPublicSnapshot(snapshot);
  });
}

export async function applyTikTokBlackjackMoonsRisk(
  playerId: number,
  sessionId: string,
) {
  return db.transaction(async (tx) => {
    const row = await loadBlackjackByPublicId(tx, playerId, sessionId);
    const snapshot = parseBlackjackSessionSnapshot(row.sessionSnapshot);
    if (snapshot.phase !== "result" || snapshot.lastNetGain <= 0) {
      return toBlackjackPublicSnapshot(snapshot);
    }
    const won = Math.random() < 0.5;
    snapshot.railChips = won
      ? snapshot.railChips + snapshot.lastNetGain
      : Math.max(0, snapshot.railChips - snapshot.lastNetGain);
    snapshot.lastNetGain = snapshot.railChips - snapshot.railBeforeHand;
    snapshot.roundResult = {
      ...(snapshot.roundResult ?? { sfx: "push", lineKey: "blackjackPush" }),
      moon: {
        lineKey: won ? "blackjackMoonHit" : "blackjackMoonMiss",
      },
    };
    await tx
      .update(tiktokBlackjackSessions)
      .set({
        sessionSnapshot: snapshot,
        updatedAt: new Date(),
      })
      .where(eq(tiktokBlackjackSessions.id, row.id));
    return toBlackjackPublicSnapshot(snapshot);
  });
}

export async function nextTikTokBlackjackRound(playerId: number, sessionId: string) {
  return db.transaction(async (tx) => {
    const row = await loadBlackjackByPublicId(tx, playerId, sessionId);
    const snapshot = parseBlackjackSessionSnapshot(row.sessionSnapshot);
    const table = BLACKJACK_TABLES.find((item) => item.id === snapshot.seatedTableId);
    if (!table) {
      throw conflictError("Blackjack table state is invalid.");
    }
    const next = {
      ...snapshot,
      phase: "betting" as const,
      playerHand: [],
      dealerHand: [],
      currentBet: 0,
      lastNetGain: 0,
      doubled: false,
      roundResolved: false,
      roundResult: null,
      stagingBet: table.minBet,
    };
    await tx
      .update(tiktokBlackjackSessions)
      .set({
        phase: next.phase,
        sessionSnapshot: next,
        updatedAt: new Date(),
      })
      .where(eq(tiktokBlackjackSessions.id, row.id));
    return toBlackjackPublicSnapshot(next);
  });
}

export async function leaveTikTokBlackjack(playerId: number, sessionId: string) {
  return db.transaction(async (tx) => {
    const row = await loadBlackjackByPublicId(tx, playerId, sessionId);
    const snapshot = parseBlackjackSessionSnapshot(row.sessionSnapshot);
    const story = await loadStoryStateRow(tx, playerId);
    const runRow = await activeRunRowForStory(tx, story);
    if (!runRow) {
      throw conflictError("No active run to receive blackjack rail chips.");
    }
    const activeBuffs = await loadPendingBuffRows(tx, playerId);
    const run = parseInternalRunRow(runRow, activeBuffs);
    const nextRunTotal = run.scratchTotal + snapshot.railChips;
    await tx
      .update(tiktokRuns)
      .set({
        scratchTotal: nextRunTotal,
        updatedAt: new Date(),
      })
      .where(eq(tiktokRuns.id, runRow.id));
    await syncRunVault(tx, playerId, nextRunTotal);
    await tx
      .update(tiktokBlackjackSessions)
      .set({
        status: "closed",
        closedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(tiktokBlackjackSessions.id, row.id));
    await tx
      .update(tiktokStoryState)
      .set({
        activeContextKind: "run",
        activeBlackjackSessionId: null,
        updatedAt: new Date(),
      })
      .where(eq(tiktokStoryState.playerId, playerId));
    const [updatedRun] = await tx
      .select()
      .from(tiktokRuns)
      .where(eq(tiktokRuns.id, runRow.id))
      .limit(1);
    if (!updatedRun) {
      throw conflictError("Updated TikTok run is missing.");
    }
    return parseRunRow(updatedRun, activeBuffs);
  });
}

export async function exitTikTokBlackjackHome(playerId: number, sessionId: string) {
  const run = await leaveTikTokBlackjack(playerId, sessionId);
  return closeTikTokRunDay(playerId, run.runId, {
    sourceStage: "blackjack-exit",
  });
}
