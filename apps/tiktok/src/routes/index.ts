import type {
  AppRoute,
  AppTab,
  BlackjackRouteSegment,
  LegalDocumentTab,
  OffBooksRouteSegment,
  PlayStage,
  PlayState,
  ScratchLotteryRouteSegment,
} from "../app-types";

export const PLAY_STAGES: readonly PlayStage[] = [
  "intro",
  "ticket",
  "decision",
  "ticket-final",
  "bust",
  "ticket-win",
  "walk-away",
  "blackjack",
  "spill-job",
  "off-books",
];

/** Legacy hash segments still accepted when parsing URLs. */
const PLAY_STAGE_ALIASES: Readonly<Record<string, PlayStage>> = {
  rex: "blackjack",
  /** Old win URL now lands on blackjack table (result handled by phase). */
  "rex-win": "blackjack",
  "blackjack-win": "blackjack",
};

export function isAppTab(value: string | undefined): value is AppTab {
  return (
    value === "play" ||
    value === "story" ||
    value === "privacy-policy" ||
    value === "achievement" ||
    value === "notifications" ||
    value === "profile" ||
    value === "gatcha" ||
    value === "market"
  );
}

function parseLegalDocumentType(raw: string | null): LegalDocumentTab {
  return raw === "2" ? "terms-of-service" : "privacy-policy";
}

function buildLegalDocumentType(documentTab: LegalDocumentTab | undefined): "1" | "2" {
  return documentTab === "terms-of-service" ? "2" : "1";
}

export function parsePlayStageSegment(segment: string): PlayStage | null {
  const mapped = PLAY_STAGE_ALIASES[segment];
  if (mapped) {
    return mapped;
  }
  return PLAY_STAGES.includes(segment as PlayStage) ? (segment as PlayStage) : null;
}

export function blackjackRouteSegmentFromPlay(play: PlayState): BlackjackRouteSegment {
  if (play.stage !== "blackjack") {
    return "hall";
  }

  return play.blackjackVenuePhase === "seated" ? "table" : "hall";
}

export function scratchLotteryRouteSegmentFromPlay(play: PlayState): ScratchLotteryRouteSegment {
  if (
    play.stage === "ticket" &&
    play.scratchLottery?.activeCard &&
    play.scratchLottery.phase !== "shop" &&
    play.scratchLottery.phase !== "purchase_pending"
  ) {
    return "scratch-active-card";
  }
  return "scratch-shop";
}

export function offBooksRouteSegmentFromPlay(play: PlayState): OffBooksRouteSegment {
  if (play.stage !== "off-books") {
    return "board";
  }

  return play.offBooksPhase === "board" ? "board" : "review";
}

export function getPlayRouteFromState(play: PlayState): AppRoute {
  if (play.stage === "blackjack") {
    return {
      tab: "play",
      stage: "blackjack",
      blackjackSegment: blackjackRouteSegmentFromPlay(play),
    };
  }

  if (play.stage === "ticket" && play.scratchLottery) {
    return {
      tab: "play",
      stage: "ticket",
      scratchLotterySegment: scratchLotteryRouteSegmentFromPlay(play),
    };
  }

  if (play.stage === "off-books") {
    return {
      tab: "play",
      stage: "off-books",
      offBooksSegment: offBooksRouteSegmentFromPlay(play),
    };
  }

  return { tab: "play", stage: play.stage };
}

/** Single-stage shorthand; blackjack defaults to lounge hash, off-books defaults to the board. */
export function getPlayRoute(stage: PlayStage): AppRoute {
  if (stage === "blackjack") {
    return { tab: "play", stage: "blackjack", blackjackSegment: "hall" };
  }

  if (stage === "off-books") {
    return { tab: "play", stage: "off-books", offBooksSegment: "board" };
  }

  return {
    tab: "play",
    stage,
  };
}

export function buildRouteHash(route: AppRoute, fallbackStage: PlayStage): string {
  if (route.tab !== "play") {
    if (route.tab === "privacy-policy") {
      return `#/privacy-policy?type=${buildLegalDocumentType(route.legalDocumentTab)}`;
    }

    return `#/${route.tab}`;
  }

  const stage = route.stage ?? fallbackStage;
  if (stage === "blackjack") {
    const segment = route.blackjackSegment ?? "hall";
    return `#/play/blackjack/${segment}`;
  }

  if (stage === "ticket" && route.scratchLotterySegment) {
    return `#/play/ticket/${route.scratchLotterySegment}`;
  }

  if (stage === "off-books") {
    const segment = route.offBooksSegment ?? "board";
    return `#/play/off-books/${segment}`;
  }

  return `#/play/${stage}`;
}

export function parseHashRoute(hash: string, fallbackStage: PlayStage): AppRoute | null {
  const trimmed = hash.replace(/^#\/?/, "").trim();
  if (!trimmed) {
    return null;
  }

  const queryIndex = trimmed.indexOf("?");
  const path = queryIndex >= 0 ? trimmed.slice(0, queryIndex) : trimmed;
  const query = queryIndex >= 0 ? trimmed.slice(queryIndex + 1) : "";
  const params = new URLSearchParams(query);
  const parts = path.split("/").filter(Boolean);
  const [first, second, third] = parts;
  if (!isAppTab(first)) {
    return null;
  }

  if (first !== "play") {
    if (first === "privacy-policy") {
      return {
        tab: "privacy-policy",
        legalDocumentTab: parseLegalDocumentType(params.get("type")),
      };
    }

    return { tab: first };
  }

  if (!second) {
    return { tab: "play", stage: fallbackStage };
  }

  const stage = parsePlayStageSegment(second);
  if (!stage) {
    return null;
  }

  if (stage === "blackjack") {
    if (third !== undefined && third !== "hall" && third !== "table") {
      return null;
    }

    const blackjackSegment: BlackjackRouteSegment = third === "table" ? "table" : "hall";

    return {
      tab: "play",
      stage: "blackjack",
      blackjackSegment,
    };
  }

  if (stage === "ticket") {
    if (third === undefined) {
      return {
        tab: "play",
        stage: "ticket",
      };
    }

    if (third === "scratch-shop" || third === "scratch-active-card") {
      return {
        tab: "play",
        stage: "ticket",
        scratchLotterySegment: third,
      };
    }

    return null;
  }

  if (stage === "off-books") {
    if (third === undefined || third === "board") {
      /** Legacy flat off-books URL now lands on the board page route. */
      return {
        tab: "play",
        stage: "off-books",
        offBooksSegment: "board",
      };
    }

    if (third === "review") {
      return {
        tab: "play",
        stage: "off-books",
        offBooksSegment: "review",
      };
    }

    return null;
  }

  if (third !== undefined) {
    return null;
  }

  return {
    tab: "play",
    stage,
  };
}
