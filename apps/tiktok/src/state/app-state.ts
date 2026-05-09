import type {
  AppLocale,
  AppState,
  BlackjackSeat,
  HubEngagementState,
  LiveDataState,
  MarketState,
  OffBooksBoardState,
  OffBooksPhase,
  OffBooksSettlementState,
  OffBooksStoredSession,
  PendingBuff,
  PlayState,
  PlayStage,
  PlayerNotification,
  PlayerNotificationType,
  ScratchLotteryState,
  ScratchOutcome,
  ScratchSlot,
  SlotMachineState,
  StoryDayJournalEntry,
  StoredProgress,
} from "../app-types";
import { BLACKJACK_MIN_BET, npcSeatId, YOU_SEAT_ID } from "../blackjack/logic";
import type { BlackjackTableSpec } from "../blackjack/tables";
import { BLACKJACK_TABLE_ORDER, canAffordTableSeat, getBlackjackTable } from "../blackjack/tables";
import { parseStoredLocale } from "../i18n";
import { normalizePlayerNotificationAction } from "../player-notifications";
import {
  createInitialOffBooksPsych,
  generateOffBooksBoard,
  normalizeJobRates,
  type Job as OffBooksJob,
  type OffBooksTag,
  type OffBooksToolId,
} from "../off-the-books-job";
import { cloneSpillJobState, createSpillJobBetState } from "../spill-job-cups/session";
import { cloneBossLoan } from "./boss-loan-sync";
import { createMarketState } from "./market-state";
import { defaultInitialBet, STARTING_SLOT_COINS } from "../slot-machine/logic";

export const STARTING_CASH = 20;
export const STARTING_WALLET_CASH = 100;

/** Default pour mini-game stake (`finalReward = round(stake * multiplier)`). */
export const DEFAULT_SPILL_JOB_BASE_REWARD = 20;

const STORY_JOURNAL_CAP = 40;

const PLAYER_NOTIFICATION_TYPES: readonly PlayerNotificationType[] = ["job", "loan", "market", "game", "spill"];

function createInitialHubEngagement(): HubEngagementState {
  return {
    freeSlotSpins: 0,
    blackjackDoubleTokens: 0,
    highMultiplierTickets: 0,
    lastOutcome: null,
  };
}

const DEFAULT_WAKE_MESSAGE_KEY: Record<PlayerNotificationType, string> = {
  job: "wakeNudgeJob",
  loan: "wakeNudgeLoan",
  market: "wakeNudgeMarket",
  game: "wakeNudgeGame",
  spill: "wakeNudgeSpill",
};

function parsePendingBuffs(raw: unknown): PendingBuff[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const rows: PendingBuff[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const rec = item as { id?: unknown; kind?: unknown; consumesOn?: unknown };
    if (typeof rec.id !== "string" || !rec.id.trim()) {
      continue;
    }
    if (rec.kind !== "scratch_double" && rec.kind !== "rex_x3" && rec.kind !== "lucky_chip") {
      continue;
    }
    if (rec.consumesOn !== "scratch" && rec.consumesOn !== "rex" && rec.consumesOn !== "any") {
      continue;
    }
    rows.push({
      id: rec.id,
      kind: rec.kind,
      consumesOn: rec.consumesOn,
    });
  }

  return rows;
}

function parsePendingPlayerNotifications(raw: unknown): PlayerNotification[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const rows: PlayerNotification[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const rec = item as { type?: unknown; messageKey?: unknown; action?: unknown };
    const type = rec.type;
    if (typeof type !== "string" || !PLAYER_NOTIFICATION_TYPES.includes(type as PlayerNotificationType)) {
      continue;
    }
    const actionRaw = rec.action;
    if (typeof actionRaw !== "string" || !actionRaw.trim()) {
      continue;
    }
    const messageKeyRaw = rec.messageKey;
    const messageKey =
      typeof messageKeyRaw === "string" && messageKeyRaw.trim()
        ? messageKeyRaw.trim()
        : DEFAULT_WAKE_MESSAGE_KEY[type as PlayerNotificationType];
    rows.push({
      type: type as PlayerNotificationType,
      messageKey,
      action: normalizePlayerNotificationAction(actionRaw, "intro"),
    });
    if (rows.length >= 2) {
      break;
    }
  }

  return rows;
}

type OffBooksSessionFields = Pick<
  PlayState,
  "offBooksPhase" | "offBooksJob" | "offBooksBoard" | "offBooksLastSettlement" | "offBooksPsych"
>;

const OFF_BOOKS_PHASES: readonly OffBooksPhase[] = ["board", "review", "settled"];
const OFF_BOOKS_TAGS: readonly OffBooksTag[] = ["courier", "lookout", "fence", "cleanup", "shadow"];
const OFF_BOOKS_TOOL_IDS: readonly OffBooksToolId[] = ["fixer", "lookout", "plates"];

function isOffBooksPhase(value: unknown): value is OffBooksPhase {
  return typeof value === "string" && OFF_BOOKS_PHASES.includes(value as OffBooksPhase);
}

function isOffBooksTag(value: unknown): value is OffBooksTag {
  return typeof value === "string" && OFF_BOOKS_TAGS.includes(value as OffBooksTag);
}

function isOffBooksToolId(value: unknown): value is OffBooksToolId {
  return typeof value === "string" && OFF_BOOKS_TOOL_IDS.includes(value as OffBooksToolId);
}

function cloneOffBooksJob(job: OffBooksJob | null): OffBooksJob | null {
  return job ? { ...job } : null;
}

function cloneOffBooksBoard(board: OffBooksBoardState | null): OffBooksBoardState | null {
  if (!board) {
    return null;
  }
  return {
    jobs: board.jobs.map((job) => ({ ...job })),
    selectedId: board.selectedId,
    tool: board.tool,
  };
}

function cloneOffBooksSettlement(settlement: OffBooksSettlementState | null): OffBooksSettlementState | null {
  return settlement ? { ...settlement } : null;
}

function cloneOffBooksSessionFields(source?: Partial<OffBooksSessionFields> | null): OffBooksSessionFields {
  return {
    offBooksPhase: isOffBooksPhase(source?.offBooksPhase) ? source.offBooksPhase : "board",
    offBooksJob: cloneOffBooksJob(source?.offBooksJob ?? null),
    offBooksBoard: cloneOffBooksBoard(source?.offBooksBoard ?? null),
    offBooksLastSettlement: cloneOffBooksSettlement(source?.offBooksLastSettlement ?? null),
    offBooksPsych: source?.offBooksPsych
      ? {
          luckNudge:
            typeof source.offBooksPsych.luckNudge === "number" && Number.isFinite(source.offBooksPsych.luckNudge)
              ? source.offBooksPsych.luckNudge
              : 0,
          streakSuccesses:
            typeof source.offBooksPsych.streakSuccesses === "number" &&
            Number.isFinite(source.offBooksPsych.streakSuccesses)
              ? Math.max(0, Math.floor(source.offBooksPsych.streakSuccesses))
              : 0,
          heat:
            typeof source.offBooksPsych.heat === "number" && Number.isFinite(source.offBooksPsych.heat)
              ? Math.max(0, Math.min(5, source.offBooksPsych.heat))
              : 0,
        }
      : createInitialOffBooksPsych(),
  };
}

function initialOffBooksFields(source?: Partial<OffBooksSessionFields> | null): OffBooksSessionFields {
  return cloneOffBooksSessionFields(source);
}

function createOffBooksBoardState(locale: AppLocale, heat: number): OffBooksBoardState {
  return {
    jobs: generateOffBooksBoard(locale, heat, Math.random),
    selectedId: null,
    tool: null,
  };
}

function createFreshOffBooksSession(locale: AppLocale, source?: Partial<OffBooksSessionFields> | null): OffBooksSessionFields {
  const seed = cloneOffBooksSessionFields(source);
  return {
    offBooksPhase: "board",
    offBooksJob: null,
    offBooksBoard: createOffBooksBoardState(locale, seed.offBooksPsych.heat),
    offBooksLastSettlement: null,
    offBooksPsych: seed.offBooksPsych,
  };
}

/** Random shady job offer (economy + localized flavor). */
export function generateOffBooksJob(locale: AppLocale, heat = 0): OffBooksJob {
  return generateOffBooksBoard(locale, heat, Math.random)[0]!;
}

function parseOffBooksJob(raw: unknown): OffBooksJob | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const rec = raw as Record<string, unknown>;
  if (typeof rec.id !== "string" || typeof rec.title !== "string" || typeof rec.description !== "string") {
    return null;
  }
  const reward = typeof rec.reward === "number" && Number.isFinite(rec.reward) ? Math.max(0, Math.floor(rec.reward)) : NaN;
  const successRate = typeof rec.successRate === "number" && Number.isFinite(rec.successRate) ? rec.successRate : NaN;
  const partialRate = typeof rec.partialRate === "number" && Number.isFinite(rec.partialRate) ? rec.partialRate : NaN;
  const failRate = typeof rec.failRate === "number" && Number.isFinite(rec.failRate) ? rec.failRate : NaN;
  if (!Number.isFinite(reward) || !Number.isFinite(successRate) || !Number.isFinite(partialRate) || !Number.isFinite(failRate)) {
    return null;
  }
  const parsed: OffBooksJob = normalizeJobRates({
    id: rec.id,
    title: rec.title,
    description: rec.description,
    reward,
    successRate,
    partialRate,
    failRate,
    tag: isOffBooksTag(rec.tag) ? rec.tag : undefined,
    bustPenalty:
      typeof rec.bustPenalty === "number" && Number.isFinite(rec.bustPenalty)
        ? Math.max(0, Math.floor(rec.bustPenalty))
        : undefined,
    partialFraction:
      typeof rec.partialFraction === "number" && Number.isFinite(rec.partialFraction)
        ? Math.max(0, Math.min(1, rec.partialFraction))
        : undefined,
  });
  return parsed;
}

function parseOffBooksBoard(raw: unknown): OffBooksBoardState | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const rec = raw as Record<string, unknown>;
  if (!Array.isArray(rec.jobs)) {
    return null;
  }
  const jobs = rec.jobs.map(parseOffBooksJob).filter((job): job is OffBooksJob => Boolean(job));
  if (jobs.length === 0) {
    return null;
  }
  const selectedId = typeof rec.selectedId === "string" && jobs.some((job) => job.id === rec.selectedId) ? rec.selectedId : null;
  return {
    jobs,
    selectedId,
    tool: isOffBooksToolId(rec.tool) ? rec.tool : null,
  };
}

function parseOffBooksSettlement(raw: unknown): OffBooksSettlementState | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const rec = raw as Record<string, unknown>;
  if (rec.result !== "success" && rec.result !== "partial" && rec.result !== "fail") {
    return null;
  }
  const reward = typeof rec.reward === "number" && Number.isFinite(rec.reward) ? Math.max(0, Math.floor(rec.reward)) : NaN;
  const newBalance = typeof rec.newBalance === "number" && Number.isFinite(rec.newBalance) ? Math.floor(rec.newBalance) : NaN;
  const penaltyCharged =
    typeof rec.penaltyCharged === "number" && Number.isFinite(rec.penaltyCharged)
      ? Math.max(0, Math.floor(rec.penaltyCharged))
      : 0;
  if (!Number.isFinite(reward) || !Number.isFinite(newBalance)) {
    return null;
  }
  return {
    result: rec.result,
    reward,
    newBalance,
    penaltyCharged,
    toolId: isOffBooksToolId(rec.toolId) ? rec.toolId : null,
  };
}

function normalizeOffBooksSession(session: OffBooksStoredSession | null | undefined, locale: AppLocale): OffBooksSessionFields {
  if (!session) {
    return initialOffBooksFields();
  }

  const rawPhase = session.phase as string | undefined;
  const phase = isOffBooksPhase(rawPhase) ? rawPhase : "board";
  const job = parseOffBooksJob(session.job);
  const board = parseOffBooksBoard(session.board);
  const lastSettlement = parseOffBooksSettlement(session.lastSettlement);
  const psych = cloneOffBooksSessionFields({
    offBooksPsych: session.psych,
  }).offBooksPsych;

  if (rawPhase === "offer" && job) {
    return {
      offBooksPhase: "review",
      offBooksJob: job,
      offBooksBoard: {
        jobs: [job],
        selectedId: job.id,
        tool: null,
      },
      offBooksLastSettlement: null,
      offBooksPsych: psych,
    };
  }

  if (phase === "review" && board && board.selectedId) {
    return {
      offBooksPhase: "review",
      offBooksJob: board.jobs.find((item) => item.id === board.selectedId) ?? job,
      offBooksBoard: board,
      offBooksLastSettlement: null,
      offBooksPsych: psych,
    };
  }

  if (phase === "settled" && lastSettlement) {
    return {
      offBooksPhase: "settled",
      offBooksJob: job,
      offBooksBoard: board,
      offBooksLastSettlement: lastSettlement,
      offBooksPsych: psych,
    };
  }

  if (board) {
    return {
      offBooksPhase: "board",
      offBooksJob: null,
      offBooksBoard: board,
      offBooksLastSettlement: null,
      offBooksPsych: psych,
    };
  }

  return createFreshOffBooksSession(locale, { offBooksPsych: psych });
}

function parseOffBooksStoredSession(raw: unknown, locale: AppLocale): OffBooksSessionFields {
  if (raw && typeof raw === "object") {
    const rec = raw as Record<string, unknown>;
    if ("phase" in rec || "board" in rec || "psych" in rec) {
      return normalizeOffBooksSession(
        {
          phase: rec.phase as OffBooksPhase,
          job: parseOffBooksJob(rec.job),
          board: parseOffBooksBoard(rec.board),
          lastSettlement: parseOffBooksSettlement(rec.lastSettlement),
          psych: cloneOffBooksSessionFields({
            offBooksPsych: rec.psych as OffBooksSessionFields["offBooksPsych"],
          }).offBooksPsych,
        },
        locale,
      );
    }
  }

  if (!raw || typeof raw !== "object") {
    return initialOffBooksFields();
  }

  const rec = raw as { offBooksPhase?: unknown; offBooksJob?: unknown; offBooksHeat?: unknown };
  const legacyJob = parseOffBooksJob(rec.offBooksJob);
  if (rec.offBooksPhase === "offer" && legacyJob) {
    return {
      offBooksPhase: "review",
      offBooksJob: legacyJob,
      offBooksBoard: {
        jobs: [legacyJob],
        selectedId: legacyJob.id,
        tool: null,
      },
      offBooksLastSettlement: null,
      offBooksPsych: {
        ...createInitialOffBooksPsych(),
        heat:
          typeof rec.offBooksHeat === "number" && Number.isFinite(rec.offBooksHeat)
            ? Math.max(0, Math.min(5, rec.offBooksHeat))
            : 0,
      },
    };
  }

  return initialOffBooksFields();
}

function serializeOffBooksSession(play: PlayState): OffBooksStoredSession | undefined {
  const snapshot = cloneOffBooksSessionFields(play);
  const hasMeaningfulState =
    snapshot.offBooksBoard !== null ||
    snapshot.offBooksJob !== null ||
    snapshot.offBooksLastSettlement !== null ||
    snapshot.offBooksPsych.heat > 0 ||
    snapshot.offBooksPsych.streakSuccesses > 0 ||
    Math.abs(snapshot.offBooksPsych.luckNudge) > 0.0001;
  if (!hasMeaningfulState) {
    return undefined;
  }
  return {
    phase: snapshot.offBooksPhase,
    job: snapshot.offBooksJob,
    board: snapshot.offBooksBoard,
    lastSettlement: snapshot.offBooksLastSettlement,
    psych: snapshot.offBooksPsych,
  };
}

const DEFAULT_PROGRESS: StoredProgress = {};

export function createInitialAppState(clientKey: string, storedProgress: StoredProgress): AppState {
  return createInitialAppStateWithLiveSeed(clientKey, storedProgress);
}

export function createInitialAppStateWithLiveSeed(
  clientKey: string,
  storedProgress: StoredProgress,
): AppState {
  const locale = parseStoredLocale(storedProgress.locale);
  const storyDay = 1;
  const cash = STARTING_WALLET_CASH;
  return {
    activeTab: "play",
    toastMessage: null,
    runtimeMode: "preview",
    runtimeMessage: clientKey
      ? "Getting things ready..."
      : "This game needs an update. Please reopen it from TikTok.",
    bestTake: 0,
    runCount: 0,
    lastEnding: "lastEndingNobody",
    uiSoundMuted: storedProgress.uiSoundMuted === true,
    locale,
    play: createIntroPlayState(cash),
    live: createInitialLiveDataState(),
    eventLog: [],
    gatchaSlot: createInitialSlotMachineState(),
    achievementBadgesOpen: true,
    legalDocumentTab: "privacy-policy",
    cash,
    market: createMarketState(storyDay),
    storyDay,
    storyDayJournal: [],
    daySleepHudOpen: false,
    hubEngagement: createInitialHubEngagement(),
    pendingPlayerNotifications: [],
  };
}

function parseStoryDayJournal(raw: unknown): StoryDayJournalEntry[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const rows: StoryDayJournalEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const endedDay = (item as { endedDay?: unknown }).endedDay;
    if (typeof endedDay !== "number" || !Number.isFinite(endedDay) || endedDay < 1) {
      continue;
    }
    rows.push({ endedDay: Math.floor(endedDay) });
  }

  return rows.slice(0, STORY_JOURNAL_CAP);
}

/** Call after `storyDay` advances: records the calendar day that just ended. */
export function appendStoryDayJournalEntry(state: AppState, endedDay: number): void {
  if (endedDay < 1) {
    return;
  }
  state.storyDayJournal = [{ endedDay }, ...state.storyDayJournal].slice(0, STORY_JOURNAL_CAP);
}

export function createInitialLiveDataState(): LiveDataState {
  return {
    authStatus: "idle",
    sessionKind: "none",
    authMessage: "Signing you in...",
    dashboardMessage: "Your session will load automatically.",
    silentLoginCode: null,
    appToken: null,
    appUserId: null,
    displayName: null,
    tiktokOpenId: null,
    sessionExpiresAt: null,
  };
}

function createInitialSlotMachineState(): SlotMachineState {
  return {
    phase: "ready",
    coins: STARTING_SLOT_COINS,
    bet: defaultInitialBet(),
    spinId: null,
    lockedSymbols: null,
    lockedTier: null,
    committedBet: null,
    pendingPayoutCoins: 0,
    displaySymbols: ["cherry", "star", "coin"],
    reelsSpinning: false,
    reelsStoppedMask: [true, true, true],
    lastNpcLine: { key: "slotNpcReadyIntro" },
    toastError: null,
    settledSpinIds: [],
    history: [],
  };
}

export function loadProgress(storage: Storage, storageKey: string): StoredProgress {
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) {
      return DEFAULT_PROGRESS;
    }

    const parsed = JSON.parse(raw) as Partial<StoredProgress>;
    return {
      uiSoundMuted: parsed.uiSoundMuted === true ? true : undefined,
      locale: parsed.locale === "zh" ? "zh" : undefined,
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function persistProgress(storage: Storage, storageKey: string, state: AppState): void {
  const payload: StoredProgress = {
    uiSoundMuted: state.uiSoundMuted ? true : undefined,
    locale: state.locale === "zh" ? "zh" : undefined,
  };

  storage.setItem(storageKey, JSON.stringify(payload));
}

export function createIntroPlayState(
  startingCash = STARTING_WALLET_CASH,
  pendingBuffs: PendingBuff[] = [],
  offBooksSource?: Partial<OffBooksSessionFields> | null,
): PlayState {
  return {
    stage: "intro",
    runId: null,
    scenario: "bust",
    scratchTotal: startingCash,
    bossLoan: null,
    slots: [],
    continueLineIndex: 0,
    rexStake: startingCash,
    rexCards: [
      { rank: "10", suit: "hearts" },
      { rank: "7", suit: "clubs" },
    ],
    yoyoCards: [
      { rank: "8", suit: "spades" },
      { rank: "6", suit: "diamonds" },
    ],
    rexDrawCard: { rank: "8", suit: "diamonds" },
    rexBubbleIndex: 0,
    rexSpeechMessageKey: null,
    blackjackPhase: "betting",
    blackjackDeck: [],
    blackjackStagingBet: Math.min(BLACKJACK_MIN_BET * 2, startingCash),
    blackjackDoubled: false,
    blackjackRoundResult: null,
    blackjackSessionId: null,
    blackjackLobbyTables: [],
    blackjackVenuePhase: "lobby",
    blackjackSelectedTableId: null,
    blackjackSeatedTableId: null,
    blackjackPendingBuyIn: 0,
    blackjackRailChips: 0,
    blackjackRailBeforeHand: 0,
    blackjackEngagementPrevNet: 0,
    blackjackPayoutMultiplier: 1,
    blackjackLastNetGain: 0,
    blackjackDoubleOfferAvailable: false,
    blackjackFatePasses: 0,
    blackjackTableSeats: [],
    blackjackDealerSeatId: null,
    blackjackActiveSeatId: null,
    scratchLottery: null,
    spillJob: null,
    spillJobBaseReward: DEFAULT_SPILL_JOB_BASE_REWARD,
    spillJobLastSettlement: null,
    spillJobSettlementPending: false,
    spillJobSettleAttemptId: null,
    spillJobPendingMetrics: null,
    pendingBuffs: pendingBuffs.map((buff) => ({ ...buff })),
    ...initialOffBooksFields(offBooksSource),
  };
}

export function createTicketPlayState(
  runSeed: number,
  pendingBuffs: PendingBuff[] = [],
  offBooksSource?: Partial<OffBooksSessionFields> | null,
): PlayState {
  return createTicketPlayStateForScenario(runSeed, getScenarioForSeed(runSeed), pendingBuffs, offBooksSource);
}

export function createPlayStateForStage(
  stage: PlayStage,
  options: {
    runCount: number;
    current: PlayState;
    cash?: number;
    locale?: AppLocale;
  },
): PlayState {
  const runSeed = Math.max(1, options.runCount || 1);
  const current = options.current;
  const locale = options.locale ?? "en";

  if (stage === "intro") {
    const play = createIntroPlayState(options.cash ?? STARTING_WALLET_CASH, current.pendingBuffs, current);
    play.bossLoan = cloneBossLoan(current.bossLoan);
    return play;
  }

  if (stage === "ticket") {
    return createTicketPlayStateForScenario(
      runSeed,
      resolveScenarioForStage(stage, current, runSeed),
      current.pendingBuffs,
      current,
    );
  }

  if (stage === "decision") {
    const play = createTicketPlayStateForScenario(
      runSeed,
      resolveScenarioForStage(stage, current, runSeed),
      current.pendingBuffs,
      current,
    );
    applyDecisionSnapshot(play);
    return play;
  }

  if (stage === "ticket-final") {
    const play = createTicketPlayStateForScenario(
      runSeed,
      resolveScenarioForStage(stage, current, runSeed),
      current.pendingBuffs,
      current,
    );
    applyDecisionSnapshot(play);
    play.stage = "ticket-final";
    return play;
  }

  if (stage === "bust") {
    const play = createTicketPlayStateForScenario(runSeed, "bust", current.pendingBuffs, current);
    applyBustSnapshot(play);
    return play;
  }

  if (stage === "ticket-win") {
    const play = createTicketPlayStateForScenario(runSeed, "jackpot", current.pendingBuffs, current);
    applyTicketWinSnapshot(play);
    return play;
  }

  if (stage === "walk-away") {
    if (current.stage === "walk-away") {
      return clonePlayState(current);
    }

    if (current.stage === "ticket-win" || current.stage === "blackjack") {
      const play = clonePlayState(current);
      play.stage = "walk-away";
      if (current.stage === "blackjack") {
        const mergedVault = current.scratchTotal + current.blackjackRailChips;
        play.scratchTotal = mergedVault;
        play.blackjackRailChips = 0;
        play.blackjackVenuePhase = "lobby";
        play.blackjackSeatedTableId = null;
        play.rexStake = mergedVault;
        return play;
      }

      play.scratchTotal = current.scratchTotal;
      play.rexStake = play.scratchTotal;
      return play;
    }

    const play = createTicketPlayStateForScenario(
      runSeed,
      resolveScenarioForStage(stage, current, runSeed),
      current.pendingBuffs,
      current,
    );
    applyDecisionSnapshot(play);
    play.stage = "walk-away";
    return play;
  }

  if (stage === "blackjack") {
    return createBlackjackEntryState(runSeed, current);
  }

  if (stage === "spill-job") {
    const play = clonePlayState(current);
    play.stage = "spill-job";
    play.spillJobLastSettlement = null;
    play.spillJobSettlementPending = false;
    play.spillJobSettleAttemptId = null;
    play.spillJobPendingMetrics = null;
    if (
      typeof play.spillJobBaseReward !== "number" ||
      !Number.isFinite(play.spillJobBaseReward) ||
      play.spillJobBaseReward < 1
    ) {
      play.spillJobBaseReward = DEFAULT_SPILL_JOB_BASE_REWARD;
    } else {
      play.spillJobBaseReward = Math.floor(play.spillJobBaseReward);
    }
    play.spillJob = createSpillJobBetState();
    return play;
  }

  if (stage === "off-books") {
    const play = clonePlayState(current);
    play.stage = "off-books";
    const session = createFreshOffBooksSession(locale, {
      offBooksPsych: play.offBooksPsych,
    });
    play.offBooksPhase = session.offBooksPhase;
    play.offBooksJob = session.offBooksJob;
    play.offBooksBoard = session.offBooksBoard;
    play.offBooksLastSettlement = session.offBooksLastSettlement;
    play.offBooksPsych = session.offBooksPsych;
    return play;
  }

  throw new Error(`Unhandled play stage: ${String(stage)}`);
}

export function refreshBestTake(state: AppState, amount: number): void {
  if (amount > state.bestTake) {
    state.bestTake = amount;
  }
}

export function getDisplayCash(play: PlayState): number {
  if (play.stage === "ticket" && play.scratchLottery) {
    return play.scratchLottery.coins;
  }

  switch (play.stage) {
    case "intro":
      return play.scratchTotal;
    case "ticket":
    case "decision":
    case "ticket-final":
    case "blackjack":
    case "spill-job":
    case "off-books":
      return play.stage === "spill-job" && play.spillJob
        ? play.spillJob.nightCash
        : play.scratchTotal + play.blackjackRailChips;
    default:
      return play.scratchTotal;
  }
}

/** Balance shown in the top app chrome (gatcha tab uses slot vault coins). */
export function getShellDisplayBalance(app: AppState): number {
  if (app.activeTab === "play" && app.play.stage !== "intro") {
    return getDisplayCash(app.play);
  }
  return app.cash;
}

export function getScratchableSlot(play: PlayState): ScratchSlot | undefined {
  return getNextScratchSlot(play.slots, play.stage);
}

export function getRevealedScratchCount(slots: ScratchSlot[]): number {
  return slots.filter((slot) => slot.revealed).length;
}

function createScratchLotteryInitialState(): ScratchLotteryState {
  return {
    coins: STARTING_CASH * 5,
    phase: "shop",
    selectedSku: "cheap",
    activeCard: null,
    scratchRatio: 0,
    history: [],
  };
}

function createTicketPlayStateForScenario(
  runSeed: number,
  scenario: ScratchOutcome,
  pendingBuffs: PendingBuff[] = [],
  offBooksSource?: Partial<OffBooksSessionFields> | null,
): PlayState {
  const lineIx = (runSeed - 1) % 3;
  return {
    stage: "ticket",
    runId: null,
    scenario,
    scratchTotal: 0,
    bossLoan: null,
    slots: createScratchSlots(scenario),
    scratchLottery: createScratchLotteryInitialState(),
    continueLineIndex: lineIx,
    rexStake: 40,
    rexCards: [
      { rank: "10", suit: "hearts" },
      { rank: "7", suit: "clubs" },
    ],
    yoyoCards: [
      { rank: "8", suit: "spades" },
      { rank: "6", suit: "diamonds" },
    ],
    rexDrawCard: { rank: "8", suit: "diamonds" },
    rexBubbleIndex: lineIx,
    rexSpeechMessageKey: null,
    blackjackPhase: "betting",
    blackjackDeck: [],
    blackjackStagingBet: BLACKJACK_MIN_BET * 2,
    blackjackDoubled: false,
    blackjackRoundResult: null,
    blackjackSessionId: null,
    blackjackLobbyTables: [],
    blackjackVenuePhase: "lobby",
    blackjackSelectedTableId: null,
    blackjackSeatedTableId: null,
    blackjackPendingBuyIn: 0,
    blackjackRailChips: 0,
    blackjackRailBeforeHand: 0,
    blackjackEngagementPrevNet: 0,
    blackjackPayoutMultiplier: 1,
    blackjackLastNetGain: 0,
    blackjackDoubleOfferAvailable: false,
    blackjackFatePasses: 0,
    blackjackTableSeats: [],
    blackjackDealerSeatId: null,
    blackjackActiveSeatId: null,
    spillJob: null,
    spillJobBaseReward: DEFAULT_SPILL_JOB_BASE_REWARD,
    spillJobLastSettlement: null,
    spillJobSettlementPending: false,
    spillJobSettleAttemptId: null,
    spillJobPendingMetrics: null,
    pendingBuffs: pendingBuffs.map((buff) => ({ ...buff })),
    ...initialOffBooksFields(offBooksSource),
  };
}

function clonePlayState(play: PlayState): PlayState {
  const blackjackRoundResult = play.blackjackRoundResult
    ? {
        sfx: play.blackjackRoundResult.sfx,
        lineKey: play.blackjackRoundResult.lineKey,
        lineVars: play.blackjackRoundResult.lineVars
          ? { ...play.blackjackRoundResult.lineVars }
          : undefined,
        moon: play.blackjackRoundResult.moon
          ? {
              lineKey: play.blackjackRoundResult.moon.lineKey,
              lineVars: play.blackjackRoundResult.moon.lineVars
                ? { ...play.blackjackRoundResult.moon.lineVars }
                : undefined,
            }
          : undefined,
      }
    : null;

  return {
    ...play,
    bossLoan: cloneBossLoan(play.bossLoan),
    blackjackRoundResult,
    scratchLottery: play.scratchLottery
      ? {
          ...play.scratchLottery,
          history: [...play.scratchLottery.history],
          activeCard: play.scratchLottery.activeCard
            ? {
                ...play.scratchLottery.activeCard,
                panelSymbols: [...play.scratchLottery.activeCard.panelSymbols],
                outcome: play.scratchLottery.activeCard.outcome
                  ? { ...play.scratchLottery.activeCard.outcome }
                  : null,
              }
            : null,
        }
      : null,
    slots: play.slots.map((slot) => ({ ...slot })),
    rexCards: play.rexCards.map((card) => ({ ...card })),
    yoyoCards: play.yoyoCards.map((card) => ({ ...card })),
    rexDrawCard: { ...play.rexDrawCard },
    blackjackDeck: play.blackjackDeck.map((card) => ({ ...card })),
    blackjackLobbyTables: play.blackjackLobbyTables.map((table) => ({ ...table })),
    blackjackTableSeats: play.blackjackTableSeats.map((seat) => ({
      ...seat,
      cards: seat.cards.map((card) => ({ ...card })),
    })),
    pendingBuffs: play.pendingBuffs.map((buff) => ({ ...buff })),
    offBooksJob: play.offBooksJob ? { ...play.offBooksJob } : null,
    offBooksBoard: play.offBooksBoard
      ? {
          jobs: play.offBooksBoard.jobs.map((job) => ({ ...job })),
          selectedId: play.offBooksBoard.selectedId,
          tool: play.offBooksBoard.tool,
        }
      : null,
    offBooksLastSettlement: play.offBooksLastSettlement ? { ...play.offBooksLastSettlement } : null,
    offBooksPsych: { ...play.offBooksPsych },
    spillJobPendingMetrics: play.spillJobPendingMetrics
      ? {
          ...play.spillJobPendingMetrics,
        }
      : null,
    spillJob: cloneSpillJobState(play.spillJob),
  };
}

function resolveScenarioForStage(stage: PlayStage, current: PlayState, runSeed: number): ScratchOutcome {
  if (stage === "bust") {
    return "bust";
  }

  if (stage === "ticket-win" || stage === "blackjack") {
    return "jackpot";
  }

  if (current.stage !== "intro") {
    return current.scenario;
  }

  return getScenarioForSeed(Math.max(1, runSeed));
}

function getScenarioForSeed(runSeed: number): ScratchOutcome {
  return runSeed % 2 === 1 ? "bust" : "jackpot";
}

function applyDecisionSnapshot(play: PlayState): void {
  play.slots.forEach((slot) => {
    if (slot.id <= 1) {
      slot.revealed = true;
    }
  });
  play.scratchTotal = 40;
  play.stage = "decision";
}

function applyBustSnapshot(play: PlayState): void {
  applyDecisionSnapshot(play);
  const finalSlot = play.slots.find((slot) => slot.id === 2);
  if (finalSlot) {
    finalSlot.revealed = true;
  }
  play.scratchTotal = 0;
  play.stage = "bust";
}

function applyTicketWinSnapshot(play: PlayState): void {
  applyDecisionSnapshot(play);
  const finalSlot = play.slots.find((slot) => slot.id === 2);
  if (finalSlot) {
    finalSlot.revealed = true;
  }
  play.scratchTotal = 120;
  play.rexStake = 120;
  play.stage = "ticket-win";
}

/**
 * Display roster used for the NPC seats. `nameKey` is an i18n catalog key
 * resolved at render time so it follows the active locale.
 */
const NPC_SEAT_ROSTER: ReadonlyArray<{ nameKey: string; portrait: string }> = [
  { nameKey: "bjNpcLokoName", portrait: "🐺" },
  { nameKey: "bjNpcVitaName", portrait: "🐱" },
  { nameKey: "bjNpcBeniName", portrait: "🦊" },
  { nameKey: "bjNpcMiraName", portrait: "🐻" },
  { nameKey: "bjNpcPicoName", portrait: "🐰" },
];

/**
 * Build the NPC roster for `table.npcCount` seats. Returns an empty array
 * for 1v1 tables. Bets / cards / outcomes start cleared; the deal action
 * fills them per round.
 */
export function buildNpcSeatRoster(table: BlackjackTableSpec): BlackjackSeat[] {
  const count = Math.max(0, Math.min(NPC_SEAT_ROSTER.length, table.npcCount));
  const seats: BlackjackSeat[] = [];
  for (let i = 0; i < count; i += 1) {
    const meta = NPC_SEAT_ROSTER[i]!;
    seats.push({
      id: npcSeatId(i),
      nameKey: meta.nameKey,
      portrait: meta.portrait,
      cards: [],
      bet: 0,
      done: false,
      netGain: 0,
    });
  }
  return seats;
}

/**
 * Initial dealer seat id when first sitting at a multi-seat table. The
 * player drops in as a regular player on round 1 (i.e., the first NPC
 * deals); this puts the user-as-dealer rotation a few rounds out so the
 * felt eases in.
 */
export function initialDealerSeatId(table: BlackjackTableSpec): string | null {
  if (table.npcCount <= 0) {
    return null;
  }
  return npcSeatId(0);
}

export { YOU_SEAT_ID };

function snapBetToChipStep(amount: number): number {
  if (amount < BLACKJACK_MIN_BET) {
    return Math.max(0, amount);
  }
  const snapped = Math.floor(amount / 5) * 5;
  return Math.max(snapped, BLACKJACK_MIN_BET);
}

function createBlackjackEntryState(runSeed: number, current: PlayState): PlayState {
  const vaultWallet = blackjackBankrollFromCurrent(current);
  const bubbleIndex = Math.max(0, (runSeed - 1) % 3);
  let fatePasses = current.blackjackFatePasses ?? 0;
  if (current.stage === "ticket-win") {
    fatePasses += 1;
  }

  return {
    stage: "blackjack",
    runId: current.runId,
    scenario: "jackpot",
    scratchTotal: vaultWallet,
    bossLoan: cloneBossLoan(current.bossLoan),
    slots: [],
    scratchLottery: null,
    continueLineIndex: (runSeed - 1) % 3,
    rexStake: 0,
    rexCards: [],
    yoyoCards: [],
    rexDrawCard: { rank: "A", suit: "spades" },
    rexBubbleIndex: bubbleIndex,
    rexSpeechMessageKey: null,
    blackjackPhase: "betting",
    blackjackDeck: [],
    blackjackStagingBet: 0,
    blackjackDoubled: false,
    blackjackRoundResult: null,
    blackjackSessionId: current.blackjackSessionId,
    blackjackLobbyTables: createBlackjackLobbyPreviewTables(vaultWallet, fatePasses, current),
    blackjackVenuePhase: "lobby",
    blackjackSelectedTableId: null,
    blackjackSeatedTableId: null,
    blackjackPendingBuyIn: 0,
    blackjackRailChips: 0,
    blackjackRailBeforeHand: 0,
    blackjackEngagementPrevNet: 0,
    blackjackPayoutMultiplier: 1,
    blackjackLastNetGain: 0,
    blackjackDoubleOfferAvailable: false,
    blackjackFatePasses: fatePasses,
    blackjackTableSeats: [],
    blackjackDealerSeatId: null,
    blackjackActiveSeatId: null,
    spillJob: null,
    spillJobBaseReward: DEFAULT_SPILL_JOB_BASE_REWARD,
    spillJobLastSettlement: null,
    spillJobSettlementPending: false,
    spillJobSettleAttemptId: null,
    spillJobPendingMetrics: null,
    pendingBuffs: current.pendingBuffs.map((buff) => ({ ...buff })),
    ...initialOffBooksFields(current),
  };
}

function createBlackjackLobbyPreviewTables(
  vaultWallet: number,
  fatePasses: number,
  current: Pick<PlayState, "blackjackLobbyTables">,
): PlayState["blackjackLobbyTables"] {
  if (current.blackjackLobbyTables.length > 0) {
    return current.blackjackLobbyTables.map((table) => ({ ...table }));
  }

  return BLACKJACK_TABLE_ORDER.map((tableId) => {
    const spec = getBlackjackTable(tableId);
    return {
      id: spec.id,
      headline: spec.headline,
      tagline: spec.tagline,
      entryFee: spec.entryFee,
      minBuyIn: spec.minBuyIn,
      maxBuyIn: spec.maxBuyIn,
      minBet: spec.minBet,
      maxBet: spec.maxBet,
      fateCompBypassesCover: spec.fateCompBypassesCover,
      npcCount: spec.npcCount,
      canAfford: canAffordTableSeat(
        {
          scratchTotal: vaultWallet,
          blackjackFatePasses: fatePasses,
        },
        spec,
      ),
    };
  });
}

function blackjackBankrollFromCurrent(current: PlayState): number {
  switch (current.stage) {
    case "intro":
      return current.scratchTotal;
    case "ticket-win":
      return current.scratchTotal;
    case "walk-away":
      return current.scratchTotal;
    case "blackjack":
    case "off-books":
    case "spill-job":
      return current.scratchTotal + current.blackjackRailChips;
    default:
      return STARTING_CASH;
  }
}

export function createBlackjackTableState(runSeed: number, source: PlayState): PlayState {
  return createBlackjackEntryState(runSeed, source);
}

/** Set bar-pour stake (`finalReward = round(stake * multiplier)`) before `#/play/spill-job`. */
export function setSpillJobBaseReward(play: PlayState, coins: number): void {
  const n = Math.floor(Number(coins));
  play.spillJobBaseReward =
    Number.isFinite(n) && n >= 1 ? n : DEFAULT_SPILL_JOB_BASE_REWARD;
}

function createScratchSlots(scenario: ScratchOutcome): ScratchSlot[] {
  return [
    { id: 0, label: "+$10", kind: "cash", amount: 10, revealed: false },
    { id: 1, label: "+$30", kind: "cash", amount: 30, revealed: false },
    {
      id: 2,
      label: scenario === "bust" ? "NOTHING" : "x3",
      kind: scenario === "bust" ? "bust" : "multiplier",
      amount: scenario === "bust" ? 0 : 3,
      revealed: false,
    },
  ];
}

function getNextScratchSlot(slots: ScratchSlot[], stage: PlayStage): ScratchSlot | undefined {
  if (stage === "decision") {
    return undefined;
  }

  if (stage === "ticket-final") {
    return slots.find((slot) => slot.id === 2 && !slot.revealed);
  }

  const revealedCount = getRevealedScratchCount(slots);
  if (revealedCount >= 2) {
    return undefined;
  }

  return slots.find((slot) => slot.id === revealedCount && !slot.revealed);
}
