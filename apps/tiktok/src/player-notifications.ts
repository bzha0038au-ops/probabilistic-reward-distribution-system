import type {
  AppRoute,
  AppState,
  PlayStage,
  PlayerNotification,
  PlayerNotificationNavAction,
  PlayerNotificationType,
} from "./app-types";
import type { MessageKey } from "./i18n/catalog";
import { getPlayRoute, parseHashRoute } from "./routes";

const PLAYER_NAV_ACTIONS: readonly PlayerNotificationNavAction[] = [
  "market",
  "off-books",
  "spill-job",
  "blackjack",
  "intro",
];

const WAKE_BY_TYPE: Record<
  PlayerNotificationType,
  { messageKey: MessageKey; action: PlayerNotificationNavAction }
> = {
  job: { messageKey: "wakeNudgeJob", action: "off-books" },
  loan: { messageKey: "wakeNudgeLoan", action: "intro" },
  market: { messageKey: "wakeNudgeMarket", action: "market" },
  game: { messageKey: "wakeNudgeGame", action: "blackjack" },
  spill: { messageKey: "wakeNudgeSpill", action: "spill-job" },
};

const ALL_WAKE_TYPES: readonly PlayerNotificationType[] = ["job", "loan", "market", "game", "spill"];

function isPlayerNotificationNavAction(value: string): value is PlayerNotificationNavAction {
  return (PLAYER_NAV_ACTIONS as readonly string[]).includes(value);
}

function shuffleWakeTypes(order: PlayerNotificationType[], rng: () => number): PlayerNotificationType[] {
  const a = [...order];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const t = a[i];
    const u = a[j];
    if (t === undefined || u === undefined) {
      continue;
    }
    a[i] = u;
    a[j] = t;
  }
  return a;
}

function routeToNavAction(route: AppRoute): PlayerNotificationNavAction {
  if (route.tab === "market") {
    return "market";
  }
  if (route.tab !== "play" || route.stage === undefined) {
    return "intro";
  }
  switch (route.stage) {
    case "off-books":
      return "off-books";
    case "spill-job":
      return "spill-job";
    case "blackjack":
      return "blackjack";
    case "ticket":
      return "market";
    case "intro":
      return "intro";
    default:
      return "intro";
  }
}

/**
 * Maps a persisted strip `action` (new enum **or** legacy `#/…` hash) to `PlayerNotificationNavAction`.
 */
export function normalizePlayerNotificationAction(
  raw: string,
  fallbackStage: PlayStage,
): PlayerNotificationNavAction {
  const trimmed = raw.trim();
  if (isPlayerNotificationNavAction(trimmed)) {
    return trimmed;
  }
  return routeToNavAction(resolveNotificationNavigation(trimmed, fallbackStage));
}

/**
 * Replaces `pendingPlayerNotifications` with new post-sleep nudges (1 on day 1, else up to 2).
 */
export function enqueueWakeNotifications(state: AppState, rng: () => number = Math.random): void {
  const count = state.storyDay === 1 ? 1 : 2;
  const picked = shuffleWakeTypes([...ALL_WAKE_TYPES], rng).slice(0, count);

  const next: PlayerNotification[] = picked.map((type) => {
    const def = WAKE_BY_TYPE[type];
    return {
      type,
      messageKey: def.messageKey,
      action: def.action,
    };
  });
  state.pendingPlayerNotifications = next;
}

/** Where tapping a strip row should navigate (canonical `AppRoute`). */
export function routeForPlayerNotificationNavAction(action: PlayerNotificationNavAction): AppRoute {
  switch (action) {
    case "market":
      return { tab: "market" };
    case "off-books":
      return getPlayRoute("off-books");
    case "spill-job":
      return getPlayRoute("spill-job");
    case "blackjack":
      return getPlayRoute("blackjack");
    case "intro":
      return getPlayRoute("intro");
    default: {
      const _exhaustive: never = action;
      return getPlayRoute("intro");
    }
  }
}

/** Parse legacy hash path; malformed routes fall back to play intro. */
export function resolveNotificationNavigation(action: string, fallbackStage: PlayStage): AppRoute {
  let hash = action.trim();
  if (!hash.startsWith("#")) {
    const rest = hash.replace(/^\//, "");
    hash = `#/${rest}`;
  }

  const parsed = parseHashRoute(hash, fallbackStage);
  if (parsed === null) {
    return getPlayRoute("intro");
  }

  return parsed;
}
