import { randomUUID } from "node:crypto";

import { getTiktokScratchSkuPrice } from "@reward/shared-types/tiktok";

import type {
  TiktokBossLoan,
  TiktokHubEngagementSnapshot,
  TiktokMarketDeal,
  TiktokMarketDealId,
  TiktokMarketResult,
  TiktokMarketSnapshot,
  TiktokOffBooksJob,
  TiktokOffBooksSnapshot,
  TiktokOffBooksTool,
  TiktokPendingBuff,
  TiktokRunSnapshot,
  TiktokScratchCardSnapshot,
  TiktokScratchLotteryOutcome,
  TiktokScratchLotteryPanelSymbol,
  TiktokScratchLotteryPhase,
  TiktokScratchLotteryResult,
  TiktokScratchLotterySku,
  TiktokSlotSnapshot,
  TiktokSlotSymbol,
  TiktokSlotTier,
  TiktokStorySnapshot,
  TiktokWalletSnapshot,
} from "@reward/shared-types/tiktok";

const DEFAULT_LAST_ENDING = "lastEndingWalkAwayMoney";
const STARTING_LANDING_CASH = 100;
const STARTING_RUN_CASH = 20;
const STARTING_SCRATCH_CARD_COINS = 100;
const STARTING_SLOT_COINS = 100;
const SLOT_MIN_BET = 1;
const SLOT_MAX_BET = 50;

export const BOSS_LOAN_REPAY_MULTIPLIER = 1.5;

const SLOT_SYMBOL_ORDER: readonly TiktokSlotSymbol[] = [
  "seven",
  "cherry",
  "star",
  "coin",
  "skull",
] as const;

const SCRATCH_PANEL_SYMBOLS: ReadonlyArray<TiktokScratchLotteryPanelSymbol> = [
  { kind: "seven", glyph: "7" },
  { kind: "star", glyph: "★" },
  { kind: "diamond", glyph: "◆" },
  { kind: "heart", glyph: "♥" },
  { kind: "club", glyph: "♣" },
  { kind: "coin", glyph: "$" },
];

const BUFF_DEALS: readonly Omit<TiktokMarketDeal, "taken">[] = [
  {
    id: "double_token",
    kind: "buff",
    cost: 60,
    conservativeExpectedValue: 24,
    titleKey: "bmSkuDoubleTokenTitle",
    blurbKey: "bmSkuDoubleTokenBlurb",
  },
  {
    id: "high_roller",
    kind: "buff",
    cost: 80,
    conservativeExpectedValue: 28,
    titleKey: "bmSkuHighRollerTitle",
    blurbKey: "bmSkuHighRollerBlurb",
  },
  {
    id: "lucky_chip",
    kind: "buff",
    cost: 40,
    conservativeExpectedValue: 10,
    titleKey: "bmSkuLuckyChipTitle",
    blurbKey: "bmSkuLuckyChipBlurb",
  },
] as const;

const INSTANT_DEALS: readonly Omit<TiktokMarketDeal, "taken">[] = [
  {
    id: "cheap_chips",
    kind: "deal",
    cost: 50,
    conservativeExpectedValue: 70,
    titleKey: "bmSkuCheapChipsTitle",
    blurbKey: "bmSkuCheapChipsBlurb",
  },
  {
    id: "mystery_ticket",
    kind: "deal",
    cost: 30,
    conservativeExpectedValue: 18.5,
    titleKey: "bmSkuMysteryTicketTitle",
    blurbKey: "bmSkuMysteryTicketBlurb",
  },
] as const;

const JUNK_DEALS: readonly Omit<TiktokMarketDeal, "taken">[] = [
  {
    id: "boss_old_boot",
    kind: "junk",
    cost: 15,
    conservativeExpectedValue: 0,
    titleKey: "bmSkuBossBootTitle",
    blurbKey: "bmSkuBossBootBlurb",
  },
  {
    id: "fake_chip",
    kind: "junk",
    cost: 25,
    conservativeExpectedValue: 10,
    titleKey: "bmSkuFakeChipTitle",
    blurbKey: "bmSkuFakeChipBlurb",
  },
] as const;

export const OFF_BOOKS_TOOLS: Readonly<
  Record<TiktokOffBooksTool, { cost: number }>
> = {
  fixer: { cost: 20 },
  lookout: { cost: 10 },
  plates: { cost: 15 },
};

export type OffBooksPsych = {
  luckNudge: number;
  streakSuccesses: number;
  heat: number;
};

export const defaultHubEngagement = (): TiktokHubEngagementSnapshot => ({
  freeSlotSpins: 0,
  blackjackDoubleTokens: 0,
  highMultiplierTickets: 0,
  lastOutcome: null,
});

export const defaultWalletSnapshot = (): TiktokWalletSnapshot => ({
  landingCash: STARTING_LANDING_CASH,
  runVault: null,
  scratchCardCoins: STARTING_SCRATCH_CARD_COINS,
  slotCoins: STARTING_SLOT_COINS,
});

export const defaultStorySnapshot = (): TiktokStorySnapshot => ({
  runCount: 0,
  bestTake: 0,
  lastEnding: DEFAULT_LAST_ENDING,
  storyDay: 1,
  storyDayJournal: [],
  pendingPlayerNotifications: [],
});

export const defaultOffBooksPsych = (): OffBooksPsych => ({
  luckNudge: 0,
  streakSuccesses: 0,
  heat: 0,
});

export const buildBuffId = (storyDay: number, kind: TiktokPendingBuff["kind"]) =>
  `buff:${storyDay}:${kind}:${randomUUID()}`;

export const computeBossLoanRepay = (principal: number) => {
  const safePrincipal = Math.max(1, Math.floor(principal));
  return Math.max(1, Math.ceil(safePrincipal * BOSS_LOAN_REPAY_MULTIPLIER));
};

export const takeBossLoan = (existing: TiktokBossLoan | null, amount: number) => {
  if (existing?.isActive) {
    return null;
  }

  const principal = Math.floor(amount);
  if (!Number.isFinite(principal) || principal < 1) {
    return null;
  }

  return {
    amount: principal,
    repayAmount: computeBossLoanRepay(principal),
    isActive: true,
  } satisfies TiktokBossLoan;
};

export const resolveBossLoan = (
  balance: number,
  loan: TiktokBossLoan | null,
  force = false,
) => {
  if (!loan?.isActive) {
    return { balance, loan };
  }

  if (force) {
    return {
      balance: Math.max(0, balance - loan.repayAmount),
      loan: null,
    };
  }

  if (balance >= loan.repayAmount) {
    return {
      balance: balance - loan.repayAmount,
      loan: null,
    };
  }

  return { balance, loan };
};

const hashString = (value: string) => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

const mulberry32 = (seed: number) => {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffle = <T>(rows: readonly T[], rng: () => number) => {
  const next = [...rows];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex]!, next[index]!];
  }
  return next;
};

const pickOne = <T>(rows: readonly T[], rng: () => number) =>
  rows[Math.floor(rng() * rows.length)] ?? rows[0]!;

export const generateDailyMarket = (
  storyDay: number,
  takenDealIds: readonly TiktokMarketDealId[] = [],
  lastResult: TiktokMarketResult | null = null,
): TiktokMarketSnapshot => {
  const rng = mulberry32(hashString(`daily-market:${storyDay}`));
  const deals: TiktokMarketDeal[] = [
    { ...pickOne(BUFF_DEALS, rng), taken: false },
    { ...pickOne(INSTANT_DEALS, rng), taken: false },
  ];

  if (rng() < 0.5) {
    deals.push({ ...pickOne(JUNK_DEALS, rng), taken: false });
  }

  const shuffledDeals = shuffle(deals, rng).map((deal) => ({
    ...deal,
    taken: takenDealIds.includes(deal.id),
  }));

  return {
    storyDay,
    deals: shuffledDeals,
    takenDealIds: [...takenDealIds],
    lastResult,
  };
};

export const createInitialRun = (params: {
  runCount: number;
  storyDay: number;
  pendingBuffs: TiktokPendingBuff[];
}) => {
  const rng = mulberry32(hashString(`run:${params.runCount}:${params.storyDay}`));
  const openingA = 4 + Math.floor(rng() * 7);
  const openingB = 6 + Math.floor(rng() * 11);
  const finalRoll = rng();
  const luckyChipActive = params.pendingBuffs.some((buff) => buff.kind === "lucky_chip");

  let finalKind: "bust" | "multiplier";
  let finalAmount: number;
  if (finalRoll < (luckyChipActive ? 0.28 : 0.4)) {
    finalKind = "bust";
    finalAmount = 0;
  } else if (finalRoll < 0.84) {
    finalKind = "multiplier";
    finalAmount = 2;
  } else if (finalRoll < 0.96) {
    finalKind = "multiplier";
    finalAmount = 3;
  } else {
    finalKind = "multiplier";
    finalAmount = 5;
  }

  return {
    stage: "ticket",
    runCount: params.runCount,
    storyDay: params.storyDay,
    scratchTotal: STARTING_RUN_CASH,
    rexStake: 0,
    lastEnding: null,
    bossLoan: null,
    pendingBuffs: params.pendingBuffs,
    ticket: {
      slots: [
        {
          id: 0 as const,
          revealed: false,
          label: `$${openingA}`,
          kind: "cash" as const,
          amount: openingA,
        },
        {
          id: 1 as const,
          revealed: false,
          label: `$${openingB}`,
          kind: "cash" as const,
          amount: openingB,
        },
        {
          id: 2 as const,
          revealed: false,
          label: finalKind === "bust" ? "BUST" : `x${finalAmount}`,
          kind: finalKind,
          amount: finalKind === "bust" ? 0 : finalAmount,
        },
      ],
    },
  } satisfies Omit<TiktokRunSnapshot, "runId">;
};

export const applyOpeningReveal = (run: TiktokRunSnapshot) => {
  let awarded = 0;
  const slots = run.ticket.slots.map((slot) => {
    if (slot.id !== 0 && slot.id !== 1) {
      return slot;
    }
    if (slot.revealed) {
      return slot;
    }
    if (slot.kind === "cash") {
      awarded += slot.amount ?? 0;
    }
    return { ...slot, revealed: true };
  });

  return {
    ...run,
    stage: "decision" as const,
    scratchTotal: run.scratchTotal + awarded,
    ticket: { slots },
  };
};

export const applyFinalReveal = (run: TiktokRunSnapshot) => {
  const slots = run.ticket.slots.map((slot) =>
    slot.id === 2 ? { ...slot, revealed: true } : slot,
  );
  const finalSlot = slots.find((slot) => slot.id === 2)!;
  if (finalSlot.kind === "bust") {
    return {
      ...run,
      stage: "bust" as const,
      scratchTotal: 0,
      lastEnding: "lastEndingBust",
      ticket: { slots },
    };
  }

  const scratchDouble = run.pendingBuffs.some(
    (buff) => buff.kind === "scratch_double",
  );
  const multiplier = (finalSlot.amount ?? 1) * (scratchDouble ? 2 : 1);
  const nextTotal = run.scratchTotal * multiplier;
  return {
    ...run,
    stage: "ticket-win" as const,
    scratchTotal: nextTotal,
    rexStake: nextTotal,
    lastEnding: "lastEndingJackpot",
    ticket: { slots },
  };
};

export const clampSlotBet = (candidate: number, coins: number) => {
  const cap = Math.min(SLOT_MAX_BET, Math.max(coins, SLOT_MIN_BET));
  return Math.min(Math.max(Math.floor(candidate), SLOT_MIN_BET), cap);
};

export const evaluateSlotTier = (
  symbols: readonly [TiktokSlotSymbol, TiktokSlotSymbol, TiktokSlotSymbol],
): TiktokSlotTier => {
  if (symbols.some((symbol) => symbol === "skull")) {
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
};

export const payoutForSlotTier = (tier: TiktokSlotTier, bet: number) => {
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
};

export const rollSlotSymbols = (
  spinId: string,
): readonly [TiktokSlotSymbol, TiktokSlotSymbol, TiktokSlotSymbol] => {
  const rng = mulberry32(hashString(`slot:${spinId}`));
  const pick = () =>
    SLOT_SYMBOL_ORDER[Math.floor(rng() * SLOT_SYMBOL_ORDER.length)]!;
  return [pick(), pick(), pick()];
};

export const getScratchSkuPrice = (sku: TiktokScratchLotterySku) =>
  getTiktokScratchSkuPrice(sku);

export const rollScratchOutcome = (
  sku: TiktokScratchLotterySku,
  cardId: string,
  luckNudge = 0,
) => {
  const rng = mulberry32(hashString(`${sku}:${cardId}`));
  let roll = rng();
  roll = Math.min(0.999_999, Math.max(0, roll - luckNudge));

  const between = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  if (sku === "cheap") {
    if (roll < 0.46) {
      return {
        kind: "lose",
        payoutCoins: 0,
        labelMessageKey: "scratchLabelEmptyLine",
      } satisfies TiktokScratchLotteryResult;
    }
    if (roll < 0.86) {
      return {
        kind: "win",
        payoutCoins: between(6, 24),
        labelMessageKey: "scratchLabelSmallHit",
      } satisfies TiktokScratchLotteryResult;
    }
    return {
      kind: "bonus",
      payoutCoins: between(18, 36),
      labelMessageKey: "scratchLabelBarBonus",
    } satisfies TiktokScratchLotteryResult;
  }

  if (sku === "normal") {
    if (roll < 0.36) {
      return {
        kind: "lose",
        payoutCoins: 0,
        labelMessageKey: "scratchLabelNothingBack",
      } satisfies TiktokScratchLotteryResult;
    }
    if (roll < 0.82) {
      return {
        kind: "win",
        payoutCoins: between(18, 62),
        labelMessageKey: "scratchLabelMidWin",
      } satisfies TiktokScratchLotteryResult;
    }
    return {
      kind: "bonus",
      payoutCoins: between(55, 95),
      labelMessageKey: "scratchLabelNeonRun",
    } satisfies TiktokScratchLotteryResult;
  }

  if (roll < 0.42) {
    return {
      kind: "lose",
      payoutCoins: 0,
      labelMessageKey: "scratchLabelBurned",
    } satisfies TiktokScratchLotteryResult;
  }
  if (roll < 0.78) {
    return {
      kind: "win",
      payoutCoins: between(48, 140),
      labelMessageKey: "scratchLabelBigStrike",
    } satisfies TiktokScratchLotteryResult;
  }
  return {
    kind: "bonus",
    payoutCoins: between(120, 220),
    labelMessageKey: "scratchLabelLastCallJackpot",
  } satisfies TiktokScratchLotteryResult;
};

const pickScratchSymbol = (
  rng: () => number,
  excluded: ReadonlySet<TiktokScratchLotteryPanelSymbol["kind"]>,
) => {
  const pool = SCRATCH_PANEL_SYMBOLS.filter(
    (symbol) => !excluded.has(symbol.kind),
  );
  const choices = pool.length > 0 ? pool : SCRATCH_PANEL_SYMBOLS;
  return choices[Math.floor(rng() * choices.length)]!;
};

export const createScratchPattern = (
  outcome: TiktokScratchLotteryResult,
  cardId: string,
  panelCount = 6,
) => {
  const rng = mulberry32(hashString(`pattern:${cardId}:${outcome.kind}`));
  if (outcome.kind === "lose") {
    const result: TiktokScratchLotteryPanelSymbol[] = [];
    while (result.length < panelCount) {
      const candidate =
        SCRATCH_PANEL_SYMBOLS[
          Math.floor(rng() * SCRATCH_PANEL_SYMBOLS.length)
        ]!;
      const occurrences = result.filter(
        (symbol) => symbol.kind === candidate.kind,
      ).length;
      if (occurrences >= 2) {
        const excluded = new Set(
          result
            .filter(
              (symbol, _index, rows) =>
                rows.filter((row) => row.kind === symbol.kind).length >= 2,
            )
            .map((symbol) => symbol.kind),
        );
        result.push(pickScratchSymbol(rng, excluded));
        continue;
      }
      result.push(candidate);
    }
    return result;
  }

  const winningSymbol =
    SCRATCH_PANEL_SYMBOLS[Math.floor(rng() * SCRATCH_PANEL_SYMBOLS.length)]!;
  const winningCount = Math.min(panelCount, Math.max(3, Math.floor(panelCount / 2)));
  const slots: Array<TiktokScratchLotteryPanelSymbol | null> = new Array(
    panelCount,
  ).fill(null);
  let placed = 0;
  while (placed < winningCount) {
    const slotIndex = Math.floor(rng() * panelCount);
    if (slots[slotIndex] === null) {
      slots[slotIndex] = winningSymbol;
      placed += 1;
    }
  }

  const fillerCounts = new Map<string, number>();
  for (let index = 0; index < panelCount; index += 1) {
    if (slots[index] !== null) {
      continue;
    }

    const excluded = new Set<TiktokScratchLotteryPanelSymbol["kind"]>([
      winningSymbol.kind,
    ]);
    for (const [kind, count] of fillerCounts.entries()) {
      if (count >= 2) {
        excluded.add(kind as TiktokScratchLotteryPanelSymbol["kind"]);
      }
    }
    const filler = pickScratchSymbol(rng, excluded);
    slots[index] = filler;
    fillerCounts.set(filler.kind, (fillerCounts.get(filler.kind) ?? 0) + 1);
  }

  return slots as TiktokScratchLotteryPanelSymbol[];
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const createOffBooksBoard = (
  storyDay: number,
  heat = 0,
): TiktokOffBooksJob[] => {
  const rng = mulberry32(hashString(`off-books:${storyDay}:${heat}`));
  const presets = [
    {
      title: "SMUGGLE PACKAGE",
      description: "Move it. Don’t ask.",
      reward: 1200,
      successRate: 0.52,
      partialRate: 0.18,
      failRate: 0.3,
      partialFraction: 0.34,
      bustPenalty: 1000,
      tag: "courier",
    },
    {
      title: "SABOTAGE DEAL",
      description: "Break it before it breaks you.",
      reward: 2000,
      successRate: 0.44,
      partialRate: 0.16,
      failRate: 0.4,
      partialFraction: 0.28,
      bustPenalty: 1500,
      tag: "cleanup",
    },
    {
      title: "DEBT COLLECTION",
      description: "Gentle reminder.",
      reward: 1500,
      successRate: 0.48,
      partialRate: 0.17,
      failRate: 0.35,
      partialFraction: 0.3,
      bustPenalty: 1000,
      tag: "fence",
    },
    {
      title: "INFO EXTRACTION",
      description: "Get in. Get out. Get paid.",
      reward: 2400,
      successRate: 0.4,
      partialRate: 0.14,
      failRate: 0.46,
      partialFraction: 0.24,
      bustPenalty: 2000,
      tag: "shadow",
    },
  ] as const satisfies ReadonlyArray<Omit<TiktokOffBooksJob, "id">>;

  return presets.map((preset, index) => {
    const successRate = clamp(preset.successRate - heat * 0.03, 0.15, 0.85);
    const partialRate = clamp(preset.partialRate, 0.05, 0.55);
    const failRate = clamp(preset.failRate + heat * 0.03, 0.05, 0.6);
    const total = successRate + partialRate + failRate;
    return {
      id: `ob-${storyDay}-${index}-${Math.floor(rng() * 0xffffff).toString(36)}`,
      title: preset.title,
      description: preset.description,
      reward: preset.reward,
      successRate: successRate / total,
      partialRate: partialRate / total,
      failRate: failRate / total,
      partialFraction: preset.partialFraction,
      bustPenalty: preset.bustPenalty + heat * 5,
      tag: preset.tag,
    } satisfies TiktokOffBooksJob;
  });
};

export const runOffBooksJob = (
  job: TiktokOffBooksJob,
  psych: OffBooksPsych,
  toolId: TiktokOffBooksTool | null,
) => {
  const rng = mulberry32(hashString(`off-books-run:${job.id}:${toolId ?? "none"}`));
  const tool = toolId ? OFF_BOOKS_TOOLS[toolId] : null;
  let successRate = job.successRate + psych.luckNudge;
  let partialRate = job.partialRate;
  let failRate = job.failRate;

  if (toolId === "fixer") {
    successRate += 0.1;
    partialRate -= 0.05;
    failRate -= 0.05;
  } else if (toolId === "lookout") {
    partialRate += 0.15;
    failRate -= 0.15;
  }

  successRate = clamp(successRate, 0.04, 0.92);
  const normalizedSum = successRate + partialRate + failRate;
  successRate /= normalizedSum;
  partialRate /= normalizedSum;
  failRate /= normalizedSum;

  const roll = rng();
  let result: "success" | "partial" | "fail";
  let reward = 0;
  if (roll < successRate) {
    result = "success";
    reward = job.reward;
  } else if (roll < successRate + partialRate) {
    result = "partial";
    reward = Math.max(0, Math.floor(job.reward * (job.partialFraction ?? 0.25)));
  } else {
    result = "fail";
    reward = 0;
  }

  const penaltyCharged =
    result === "fail"
      ? toolId === "plates"
        ? 0
        : job.bustPenalty ?? Math.max(8, Math.floor(job.reward * 0.18))
      : 0;

  const nextPsych: OffBooksPsych = { ...psych };
  if (result === "fail") {
    nextPsych.streakSuccesses = 0;
    nextPsych.luckNudge = clamp(nextPsych.luckNudge + 0.027, -0.038, 0.048);
    nextPsych.heat = clamp(nextPsych.heat + 1, 0, 5);
  } else if (result === "partial") {
    nextPsych.streakSuccesses = 0;
    nextPsych.luckNudge = clamp(nextPsych.luckNudge + 0.012, -0.038, 0.048);
    nextPsych.heat = clamp(nextPsych.heat + 0.5, 0, 5);
  } else {
    nextPsych.streakSuccesses += 1;
    const streakPenalty = Math.min(nextPsych.streakSuccesses - 1, 3) * 0.007;
    nextPsych.luckNudge = clamp(
      nextPsych.luckNudge - (0.009 + streakPenalty),
      -0.038,
      0.048,
    );
    nextPsych.heat = clamp(nextPsych.heat - 0.5, 0, 5);
  }

  return {
    result,
    reward,
    penaltyCharged,
    toolCost: tool?.cost ?? 0,
    nextPsych,
  };
};

export const scoreSpillJobRound = (metrics: {
  overflow: boolean;
  fillRatio: number;
  accuracyRatio: number;
}) => {
  const safeTarget = metrics.accuracyRatio > 0 ? metrics.accuracyRatio : 1;
  const ratio = metrics.fillRatio / safeTarget;
  if (metrics.overflow || ratio > 1) {
    return { result: "bad" as const, multiplier: 0, finalReward: 0 };
  }
  if (ratio >= 0.9) {
    return { result: "perfect" as const, multiplier: 3, finalReward: 60 };
  }
  if (ratio >= 0.7) {
    return { result: "good" as const, multiplier: 1.5, finalReward: 30 };
  }
  return { result: "bad" as const, multiplier: 0, finalReward: 0 };
};

export const defaultScratchCardSnapshot = (
  rows: TiktokScratchCardSnapshot["history"] = [],
): TiktokScratchCardSnapshot => ({
  coins: STARTING_SCRATCH_CARD_COINS,
  phase: "shop",
  history: rows,
  activeCard: null,
});

export const defaultSlotSnapshot = (
  history: TiktokSlotSnapshot["history"] = [],
): TiktokSlotSnapshot => ({
  coins: STARTING_SLOT_COINS,
  bet: 5,
  phase: "ready",
  history,
});

export const defaultOffBooksSnapshot = (
  storyDay: number,
  heat = 0,
  lastSettlement: TiktokOffBooksSnapshot["lastSettlement"] = null,
): TiktokOffBooksSnapshot => ({
  phase: "board",
  heat,
  selectedId: null,
  jobs: createOffBooksBoard(storyDay, heat),
  lastSettlement,
});
