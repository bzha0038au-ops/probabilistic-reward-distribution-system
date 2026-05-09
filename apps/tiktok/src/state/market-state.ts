import type { MarketDeal, MarketDealId, MarketState } from "../app-types";

const BUFF_DEALS: readonly MarketDeal[] = [
  {
    id: "double_token",
    kind: "buff",
    cost: 60,
    conservativeExpectedValue: 24,
    titleKey: "bmSkuDoubleTokenTitle",
    blurbKey: "bmSkuDoubleTokenBlurb",
    taken: false,
  },
  {
    id: "high_roller",
    kind: "buff",
    cost: 80,
    conservativeExpectedValue: 28,
    titleKey: "bmSkuHighRollerTitle",
    blurbKey: "bmSkuHighRollerBlurb",
    taken: false,
  },
  {
    id: "lucky_chip",
    kind: "buff",
    cost: 40,
    conservativeExpectedValue: 10,
    titleKey: "bmSkuLuckyChipTitle",
    blurbKey: "bmSkuLuckyChipBlurb",
    taken: false,
  },
] as const;

const INSTANT_DEALS: readonly MarketDeal[] = [
  {
    id: "cheap_chips",
    kind: "deal",
    cost: 50,
    conservativeExpectedValue: 70,
    titleKey: "bmSkuCheapChipsTitle",
    blurbKey: "bmSkuCheapChipsBlurb",
    taken: false,
  },
  {
    id: "mystery_ticket",
    kind: "deal",
    cost: 30,
    conservativeExpectedValue: 18.5,
    titleKey: "bmSkuMysteryTicketTitle",
    blurbKey: "bmSkuMysteryTicketBlurb",
    taken: false,
  },
] as const;

const JUNK_DEALS: readonly MarketDeal[] = [
  {
    id: "boss_old_boot",
    kind: "junk",
    cost: 15,
    conservativeExpectedValue: 0,
    titleKey: "bmSkuBossBootTitle",
    blurbKey: "bmSkuBossBootBlurb",
    taken: false,
  },
  {
    id: "fake_chip",
    kind: "junk",
    cost: 25,
    conservativeExpectedValue: 10,
    titleKey: "bmSkuFakeChipTitle",
    blurbKey: "bmSkuFakeChipBlurb",
    taken: false,
  },
] as const;

const MARKET_DEAL_IDS = [
  "double_token",
  "high_roller",
  "lucky_chip",
  "cheap_chips",
  "mystery_ticket",
  "boss_old_boot",
  "fake_chip",
] as const satisfies readonly MarketDealId[];

export const MARKET_DEAL_CATALOG: Readonly<Record<MarketDealId, MarketDeal>> = {
  double_token: BUFF_DEALS[0]!,
  high_roller: BUFF_DEALS[1]!,
  lucky_chip: BUFF_DEALS[2]!,
  cheap_chips: INSTANT_DEALS[0]!,
  mystery_ticket: INSTANT_DEALS[1]!,
  boss_old_boot: JUNK_DEALS[0]!,
  fake_chip: JUNK_DEALS[1]!,
};

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickOne<T>(rows: readonly T[], rng: () => number): T {
  return rows[Math.floor(rng() * rows.length)] ?? rows[0]!;
}

function shuffle<T>(rows: readonly T[], rng: () => number): T[] {
  const next = [...rows];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

export function isMarketDealId(value: string): value is MarketDealId {
  return (MARKET_DEAL_IDS as readonly string[]).includes(value);
}

export function findMarketDealById(id: MarketDealId): MarketDeal {
  return MARKET_DEAL_CATALOG[id];
}

export function createMarketState(storyDay: number): MarketState {
  return {
    storyDay,
    deals: [],
    takenDealIds: [],
    lastResult: null,
  };
}

export function normalizeMarketState(storyDay: number, raw: unknown): MarketState {
  if (!raw || typeof raw !== "object") {
    return createMarketState(storyDay);
  }

  const rec = raw as Partial<MarketState>;
  if (rec.storyDay !== storyDay) {
    return createMarketState(storyDay);
  }

  const takenDealIds = Array.isArray(rec.takenDealIds)
    ? rec.takenDealIds.filter((value): value is MarketDealId => typeof value === "string" && isMarketDealId(value))
    : [];

  const lastResult =
    rec.lastResult &&
    typeof rec.lastResult === "object" &&
    typeof rec.lastResult.dealId === "string" &&
    isMarketDealId(rec.lastResult.dealId) &&
    typeof rec.lastResult.balance === "number" &&
    typeof rec.lastResult.netDelta === "number" &&
    typeof rec.lastResult.headline === "string" &&
    typeof rec.lastResult.detail === "string" &&
    typeof rec.lastResult.npcLine === "string"
      ? rec.lastResult
      : null;

  return {
    storyDay,
    deals: Array.isArray(rec.deals)
      ? rec.deals.filter((value): value is MarketDeal => {
          return (
            value !== null &&
            typeof value === "object" &&
            typeof value.id === "string" &&
            isMarketDealId(value.id) &&
            (value.kind === "buff" || value.kind === "deal" || value.kind === "junk") &&
            typeof value.cost === "number" &&
            typeof value.conservativeExpectedValue === "number" &&
            typeof value.titleKey === "string" &&
            typeof value.blurbKey === "string" &&
            typeof value.taken === "boolean"
          );
        })
      : [],
    takenDealIds,
    lastResult,
  };
}

export function generateDailyMarket(storyDay: number): MarketDeal[] {
  const rng = mulberry32(hashString(`daily-market:${storyDay}`));
  const rows: MarketDeal[] = [
    pickOne(BUFF_DEALS, rng),
    pickOne(INSTANT_DEALS, rng),
  ];

  if (rng() < 0.5) {
    rows.push(pickOne(JUNK_DEALS, rng));
  }

  return shuffle(rows, rng);
}
