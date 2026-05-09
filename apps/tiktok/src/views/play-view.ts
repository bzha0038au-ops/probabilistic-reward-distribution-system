import type {
  AppLocale,
  LiveDataState,
  OffBooksToolId,
  PlayStage,
  PlayState,
  ScratchLotteryActiveCard,
  ScratchLotterySku,
  ScratchSlot,
  SpillJobRoundResult,
} from "../app-types";
import { analyzeHand, analyzeHandVisible, isNaturalBlackjack } from "../blackjack/logic";
import { computeBossLoanRepay } from "../boss-loan";
import { effectiveCoverCharge } from "../blackjack/tables";
import { escapeHtml, formatMoney } from "../game-utils";
import {
  formatBlackjackRoundResultDisplay,
  interpolate,
  tr,
  type MessageKey,
  trBlackjackTableHeadline,
  trContinueLine,
  trRexSpeech,
  trScratchHistKind,
  trScratchOutcomeLabel,
} from "../i18n/catalog";
import { SCRATCH_PANEL_COUNT, getScratchSkuCatalog, getScratchSkuPrice } from "../scratch-lottery-logic";
import { OFF_BOOKS_TOOLS, applyToolToJob } from "../off-the-books-job";
import { renderBlackjackHand } from "./blackjack-card";
import { iconPlay, iconRefresh } from "./icons";
import { renderSpillJobCupsView } from "./spill-job-cups-view";
import blackjackTableMoney1 from "../assets/blackjack-table-money1.png";
import blackjackTableMoney2 from "../assets/blackjack-table-money2.png";
import scratchCardRemove from "../assets/scratch-card-remove.png";
import scratchCardCover from "../assets/scratch-card.png";
import scratchIcon1 from "../assets/scratch-icon1.png";
import scratchIcon2 from "../assets/scratch-icon2.png";
import scratchIcon3 from "../assets/scratch-icon3.png";
import scratchIcon4 from "../assets/scratch-icon4.png";
import scratchIcon5 from "../assets/scratch-icon5.png";
import scratchIcon6 from "../assets/scratch-icon6.png";
import scratchIcon7 from "../assets/scratch-icon7.png";
import scratchIcon8 from "../assets/scratch-icon8.png";
import scratchIcon9 from "../assets/scratch-icon9.png";
import scratchIcon10 from "../assets/scratch-icon10.png";
import scratchIcon11 from "../assets/scratch-icon11.png";
import scratchIcon12 from "../assets/scratch-icon12.png";
import scratchIcon13 from "../assets/scratch-icon13.png";
import scratchIcon14 from "../assets/scratch-icon14.png";
import scratchIcon15 from "../assets/scratch-icon15.png";
import scratchTop from "../assets/scratch-top.png";
import toelLoungeCardBg from "../assets/toel-lounge-cardbg.png";
import offBookCardBg from "../assets/off-book-card.png";

const STARTING_INTRO_CASH = 20;

const BLACKJACK_TABLE_BET_CHIPS = [
  { label: "100", value: 100 },
  { label: "500", value: 500 },
  { label: "1K", value: 1000 },
  { label: "5K", value: 5000 },
] as const;

interface ScratchRevealTileView {
  iconSrc: string | null;
  subtitle: string;
  title: string;
  tone: "bonus" | "cash" | "danger" | "neutral";
}

const SCRATCH_SYMBOL_ICON_POOL = {
  club: [scratchIcon6, scratchIcon1, scratchIcon14],
  coin: [scratchIcon3, scratchIcon5, scratchIcon9],
  diamond: [scratchIcon4, scratchIcon11, scratchIcon15],
  heart: [scratchIcon14, scratchIcon6, scratchIcon1],
  seven: [scratchIcon8, scratchIcon9, scratchIcon5],
  star: [scratchIcon12, scratchIcon15, scratchIcon11],
} as const;

const SCRATCH_POSITIVE_ICON_POOL = [
  scratchIcon1,
  scratchIcon3,
  scratchIcon4,
  scratchIcon5,
  scratchIcon6,
  scratchIcon8,
  scratchIcon9,
  scratchIcon11,
  scratchIcon14,
  scratchIcon15,
];

const SCRATCH_NEGATIVE_ICON_POOL = [
  scratchIcon2,
  scratchIcon7,
  scratchIcon10,
  scratchIcon12,
  scratchIcon13,
];

function pendingBuffLabel(locale: AppLocale, kind: PlayState["pendingBuffs"][number]["kind"]): string {
  if (kind === "scratch_double") {
    return tr(locale, "marketBuffScratchDouble");
  }
  if (kind === "rex_x3") {
    return tr(locale, "marketBuffRexX3");
  }
  return tr(locale, "marketBuffLuckyChip");
}

export function renderPendingBuffRibbon(play: PlayState, locale: AppLocale): string {
  if (play.stage === "intro" || play.pendingBuffs.length === 0) {
    return "";
  }

  return `
    <div class="play-buff-ribbon" role="status">
      <span class="play-buff-ribbon__label">${escapeHtml(tr(locale, "marketBuffActive"))}</span>
      <span class="play-buff-ribbon__value">${escapeHtml(
        play.pendingBuffs.map((buff) => pendingBuffLabel(locale, buff.kind)).join(" • "),
      )}</span>
    </div>
  `;
}

type BlackjackLobbyTableView = PlayState["blackjackLobbyTables"][number];

interface BlackjackHallRowView {
  tableId: BlackjackLobbyTableView["id"] | null;
  titleKey: MessageKey;
  bodyKey: MessageKey;
  theme: "green" | "blue" | "gold" | "violet";
  counts: readonly [string, string];
}

const BLACKJACK_HALL_ROWS: readonly BlackjackHallRowView[] = [
  {
    tableId: "alley",
    titleKey: "bjHallGreenTitle",
    bodyKey: "bjHallGreenBody",
    theme: "green",
    counts: ["3/7", "2/7"],
  },
  {
    tableId: "middeck",
    titleKey: "bjHallBlueTitle",
    bodyKey: "bjHallBlueBody",
    theme: "blue",
    counts: ["3/7", "3/7"],
  },
  {
    tableId: "penthouse",
    titleKey: "bjHallGoldTitle",
    bodyKey: "bjHallGoldBody",
    theme: "gold",
    counts: ["1/7", "1/7"],
  },
  {
    tableId: null,
    titleKey: "bjHallVipTitle",
    bodyKey: "bjHallVipBody",
    theme: "violet",
    counts: ["3/7", "0/7"],
  },
] as const;

function findBlackjackLobbyTable(
  play: PlayState,
  tableId: PlayState["blackjackSelectedTableId"] | PlayState["blackjackSeatedTableId"],
): BlackjackLobbyTableView | undefined {
  if (!tableId) {
    return undefined;
  }
  return play.blackjackLobbyTables.find((table) => table.id === tableId);
}

function getBlackjackOpponentDisplay(
  play: PlayState,
  locale: AppLocale,
): { name: string; subtitle: string; portrait: string } {
  const dealerSeat =
    play.blackjackDealerSeatId !== null
      ? play.blackjackTableSeats.find((seat) => seat.id === play.blackjackDealerSeatId) ?? null
      : null;

  if (dealerSeat) {
    return {
      name: tr(locale, dealerSeat.nameKey as MessageKey),
      subtitle: tr(locale, "bjDealer"),
      portrait: dealerSeat.portrait,
    };
  }

  return {
    name: tr(locale, "bjDealer"),
    subtitle: "",
    portrait: "🐶",
  };
}

function nearestBlackjackBetChipLabel(value: number): string {
  const match = BLACKJACK_TABLE_BET_CHIPS.reduce((winner, chip) => {
    const winnerDiff = Math.abs(winner.value - value);
    const nextDiff = Math.abs(chip.value - value);
    return nextDiff < winnerDiff ? chip : winner;
  }, BLACKJACK_TABLE_BET_CHIPS[0]);
  return match.label;
}

function renderBlackjackBetChips(
  play: PlayState,
  table: BlackjackLobbyTableView | undefined,
  phase: PlayState["blackjackPhase"],
): string {
  const canAdjust = phase === "betting" && table !== undefined && play.blackjackRailChips >= table.minBet;
  const cap = table ? Math.min(play.blackjackRailChips, table.maxBet) : 0;
  const currentBet =
    phase === "betting"
      ? Math.max(0, play.blackjackStagingBet)
      : Math.max(0, play.blackjackDoubled ? play.rexStake * 2 : play.rexStake);
  const highlightedLabel = nearestBlackjackBetChipLabel(currentBet <= 0 ? BLACKJACK_TABLE_BET_CHIPS[0].value : currentBet);

  const chips = BLACKJACK_TABLE_BET_CHIPS.map((chip) => {
    const active = chip.label === highlightedLabel;
    let actionAttrs = "";
    let disabled = !canAdjust;

    if (!disabled && table) {
      const target = Math.max(table.minBet, Math.min(chip.value, cap));
      if (target >= cap) {
        actionAttrs = 'data-action="blackjack-max-bet"';
        disabled = cap <= 0 || (target === currentBet && currentBet >= cap);
      } else if (target > currentBet) {
        actionAttrs = `data-action="blackjack-add-bet" data-delta="${target - currentBet}"`;
      } else if (target < currentBet) {
        actionAttrs = `data-action="blackjack-sub-bet" data-delta="${currentBet - target}"`;
      } else {
        disabled = true;
      }
    }

    return `
      <button
        type="button"
        class="bj-table-chip${active ? " bj-table-chip--active" : ""}"
        ${actionAttrs}
        ${disabled ? " disabled" : ""}
      >
        <span class="bj-table-chip__label">${chip.label}</span>
      </button>
    `;
  }).join("");

  return `<div class="bj-table__chip-row">${chips}</div>`;
}

function trBlackjackHallModalTitle(locale: AppLocale, tableId: BlackjackHallRowView["tableId"]): string {
  switch (tableId) {
    case "alley":
      return tr(locale, "bjHallGreenTitle");
    case "middeck":
      return tr(locale, "bjHallBlueTitle");
    case "penthouse":
      return tr(locale, "bjHallGoldTitle");
    default:
      return tr(locale, "bjHallGreenTitle");
  }
}

function trBlackjackBuyinVaultLevel(locale: AppLocale, tableId: BlackjackHallRowView["tableId"]): string {
  switch (tableId) {
    case "alley":
      return tr(locale, "bjBuyinVaultSafe");
    case "middeck":
      return tr(locale, "bjBuyinVaultWatched");
    case "penthouse":
      return tr(locale, "bjBuyinVaultHot");
    default:
      return tr(locale, "bjBuyinVaultSafe");
  }
}

function blackjackBuyinSheetThemeClass(tableId: BlackjackHallRowView["tableId"]): string {
  switch (tableId) {
    case "alley":
      return "bj-buyin-sheet--green";
    case "middeck":
      return "bj-buyin-sheet--blue";
    case "penthouse":
      return "bj-buyin-sheet--gold";
    default:
      return "bj-buyin-sheet--green";
  }
}

function formatSpillMultiplier(mult: number): string {
  if (mult === 1.5) {
    return "1.5";
  }
  if (Number.isInteger(mult)) {
    return String(mult);
  }
  return String(mult);
}

function renderSpillJobRoundPanel(last: SpillJobRoundResult, locale: AppLocale): string {
  const gradeLine =
    last.result === "perfect"
      ? tr(locale, "spillJobGradePerfect")
      : last.result === "good"
        ? tr(locale, "spillJobGradeGood")
        : tr(locale, "spillJobGradeBad");
  const mult = formatSpillMultiplier(last.multiplier);
  const summary = interpolate(tr(locale, "spillJobResultSummary"), {
    grade: gradeLine,
    amount: formatMoney(last.finalReward),
    mult,
  });
  return `
    <div class="spill-job-view__round" role="status">
      <p class="spill-job-view__round-detail">${escapeHtml(summary)}</p>
      <div class="spill-job-view__round-actions">
        <button type="button" class="main-cta" data-action="spill-job-play-again">
          ${escapeHtml(tr(locale, "spillJobPlayAgain"))}
        </button>
        <button type="button" class="secondary-cta" data-action="spill-job-back-bar">
          ${escapeHtml(tr(locale, "spillJobBackBar"))}
        </button>
      </div>
    </div>
  `;
}

function renderSpillJobPendingPanel(locale: AppLocale): string {
  return `
    <div class="spill-job-view__round" role="status" aria-live="polite">
      <p class="spill-job-view__round-detail">${escapeHtml(tr(locale, "spillJobSettling"))}</p>
    </div>
  `;
}

function renderSpillJobRetryPanel(locale: AppLocale): string {
  return `
    <div class="spill-job-view__round" role="status">
      <p class="spill-job-view__round-detail">${escapeHtml(tr(locale, "spillJobRetryHint"))}</p>
      <div class="spill-job-view__round-actions">
        <button type="button" class="main-cta" data-action="spill-job-retry-settlement">
          ${escapeHtml(tr(locale, "spillJobRetry"))}
        </button>
        <button type="button" class="secondary-cta" data-action="spill-job-back-bar">
          ${escapeHtml(tr(locale, "spillJobBackBar"))}
        </button>
      </div>
    </div>
  `;
}


function offBooksPct(value: number): number {
  return Math.round(Math.max(0, value) * 100);
}

function offBooksToolCopyKeys(toolId: OffBooksToolId): { title: MessageKey; cost: MessageKey; effect: MessageKey } {
  const copy: Readonly<Record<OffBooksToolId, { title: MessageKey; cost: MessageKey; effect: MessageKey }>> = {
    fixer: {
      title: "offBooksToolFixerTitle",
      cost: "offBooksToolFixerCost",
      effect: "offBooksToolFixerEffect",
    },
    lookout: {
      title: "offBooksToolLookoutTitle",
      cost: "offBooksToolLookoutCost",
      effect: "offBooksToolLookoutEffect",
    },
    plates: {
      title: "offBooksToolPlatesTitle",
      cost: "offBooksToolPlatesCost",
      effect: "offBooksToolPlatesEffect",
    },
  };
  return copy[toolId];
}

function renderOffBooksToolArt(toolId: OffBooksToolId): string {
  switch (toolId) {
    case "fixer":
      return `
        <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M48.5 8.5c-4.8-1.3-10 .1-13.5 3.7l7.4 7.4-6.7 6.7-7.4-7.4c-3.5 3.5-4.9 8.6-3.7 13.4l-14 14c-3.4 3.4-3.4 8.9 0 12.3 3.4 3.4 8.9 3.4 12.3 0l14-14c4.8 1.2 9.9-.2 13.4-3.7l-7.4-7.4 6.7-6.7 7.4 7.4c3.6-3.5 5-8.7 3.7-13.5L48.5 8.5Z" fill="#1B120B"/>
          <circle cx="18.5" cy="45.5" r="3.5" fill="#F0D8A4"/>
        </svg>
      `;
    case "lookout":
      return `
        <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M6 32c6.5-10.6 15.2-16 26-16s19.5 5.4 26 16c-6.5 10.6-15.2 16-26 16S12.5 42.6 6 32Z" fill="#1B120B"/>
          <circle cx="32" cy="32" r="11" fill="#F0D8A4"/>
          <circle cx="32" cy="32" r="5.5" fill="#1B120B"/>
        </svg>
      `;
    case "plates":
      return `
        <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="10" y="18" width="44" height="28" rx="6" fill="#1B120B"/>
          <rect x="16" y="24" width="32" height="16" rx="3" fill="#F0D8A4"/>
          <path d="M22 32h6M36 32h6" stroke="#1B120B" stroke-width="3.5" stroke-linecap="round"/>
        </svg>
      `;
  }
}

function renderOffBooksOddsBar(job: NonNullable<PlayState["offBooksJob"]>, locale: AppLocale): string {
  const winPct = offBooksPct(job.successRate);
  const narrowPct = offBooksPct(job.partialRate);
  const missPct = Math.max(0, 100 - winPct - narrowPct);
  return `
    <div class="off-books-view__odds-meta off-books-review-sheet__odds-grid">
      <div class="off-books-review-sheet__odd">
        <span class="off-books-review-sheet__odd-label">${escapeHtml(tr(locale, "offBooksOddsWin"))}</span>
        <strong class="off-books-review-sheet__odd-value">${winPct}%</strong>
      </div>
      <div class="off-books-review-sheet__odd">
        <span class="off-books-review-sheet__odd-label">${escapeHtml(tr(locale, "offBooksOddsNarrow"))}</span>
        <strong class="off-books-review-sheet__odd-value">${narrowPct}%</strong>
      </div>
      <div class="off-books-review-sheet__odd">
        <span class="off-books-review-sheet__odd-label">${escapeHtml(tr(locale, "offBooksOddsMiss"))}</span>
        <strong class="off-books-review-sheet__odd-value">${missPct}%</strong>
      </div>
    </div>
    <div class="off-books-view__odds-bar off-books-review-sheet__odds-bar" aria-hidden="true">
      <span class="off-books-view__odds-seg off-books-view__odds-seg--win" style="--seg:${winPct}%"></span>
      <span class="off-books-view__odds-seg off-books-view__odds-seg--narrow" style="--seg:${narrowPct}%"></span>
      <span class="off-books-view__odds-seg off-books-view__odds-seg--miss" style="--seg:${missPct}%"></span>
    </div>
  `;
}

function formatOffBooksPenalty(amount: number): string {
  const safeAmount = Math.max(0, Math.round(amount));
  return `-${formatMoney(safeAmount)}`;
}

function resolveOffBooksBoardDisplayCopy(
  locale: AppLocale,
  index: number,
  fallbackTitle: string,
  fallbackDescription: string,
): { title: string; description: string } {
  const copyTable: ReadonlyArray<{ titleKey: MessageKey; descriptionKey: MessageKey }> = [
    { titleKey: "offBooksBoardJob1Title", descriptionKey: "offBooksBoardJob1Desc" },
    { titleKey: "offBooksBoardJob2Title", descriptionKey: "offBooksBoardJob2Desc" },
    { titleKey: "offBooksBoardJob3Title", descriptionKey: "offBooksBoardJob3Desc" },
    { titleKey: "offBooksBoardJob4Title", descriptionKey: "offBooksBoardJob4Desc" },
  ];
  const copy = copyTable[index];
  if (!copy) {
    return { title: fallbackTitle, description: fallbackDescription };
  }
  return {
    title: tr(locale, copy.titleKey),
    description: tr(locale, copy.descriptionKey),
  };
}

function renderOffBooksRiskScale(job: NonNullable<PlayState["offBooksJob"]>, locale: AppLocale): string {
  const filledPct = 82;
  const lowPct = Math.max(18, Math.round(job.successRate * filledPct));
  const medPct = Math.max(12, Math.round(job.partialRate * filledPct));
  const highPct = Math.max(16, Math.max(0, filledPct - lowPct - medPct));
  return `
    <div class="off-books-board-card__risk">
      <div class="off-books-board-card__riskLabels">
        <span>${escapeHtml(tr(locale, "offBooksRiskLow"))}</span>
        <span>${escapeHtml(tr(locale, "offBooksRiskMed"))}</span>
        <span>${escapeHtml(tr(locale, "offBooksRiskHigh"))}</span>
      </div>
      <div class="off-books-board-card__riskTrack" aria-hidden="true">
        <span class="off-books-board-card__riskFill off-books-board-card__riskFill--low" style="width:${lowPct}%"></span>
        <span class="off-books-board-card__riskFill off-books-board-card__riskFill--med" style="width:${medPct}%"></span>
        <span class="off-books-board-card__riskFill off-books-board-card__riskFill--high" style="width:${highPct}%"></span>
      </div>
    </div>
  `;
}

function renderOffBooksBoard(play: PlayState, locale: AppLocale): string {
  const board = play.offBooksBoard;
  if (!board || board.jobs.length === 0) {
    return `
      <div class="view off-books-view off-books-view--board">
        <p class="off-books-view__empty">${escapeHtml(tr(locale, "comingSoon"))}</p>
        <button type="button" class="secondary-cta" data-action="off-books-done">${escapeHtml(tr(locale, "offBooksDone"))}</button>
      </div>
    `;
  }

  const cards = board.jobs
    .map((job, index) => {
      const active = board.selectedId === job.id ? " off-books-board-card--selected" : "";
      const displayCopy = resolveOffBooksBoardDisplayCopy(locale, index, job.title, job.description);
      return `
        <button
          type="button"
          class="off-books-board-card${active}"
          data-action="off-books-pick-gig"
          data-gig-id="${escapeHtml(job.id)}"
          style="--off-books-card-art:url('${offBookCardBg}')"
        >
          <div class="off-books-board-card__copy">
            <h2>${escapeHtml(displayCopy.title)}</h2>
            <p>${escapeHtml(displayCopy.description)}</p>
          </div>
          <div class="off-books-board-card__amounts">
            <div class="off-books-board-card__amount off-books-board-card__amount--reward">
              <span>${escapeHtml(tr(locale, "offBooksRewardLabel"))}</span>
              <strong>${escapeHtml(formatMoney(job.reward))}</strong>
            </div>
            <div class="off-books-board-card__amount off-books-board-card__amount--penalty">
              <span>${escapeHtml(tr(locale, "offBooksPenaltyLabel"))}</span>
              <strong>${escapeHtml(formatOffBooksPenalty(job.bustPenalty ?? 0))}</strong>
            </div>
          </div>
          ${renderOffBooksRiskScale(job, locale)}
        </button>
      `;
    })
    .join("");

  return `
    <div class="view off-books-view off-books-view--board">
      <header class="off-books-board-hero">
        <h1>${escapeHtml(tr(locale, "offBooksBoardEyebrow"))}</h1>
        <p>${escapeHtml(tr(locale, "offBooksBoardSubtitle")).replaceAll("\n", "<br>")}</p>
      </header>
      <div class="off-books-board-list">${cards}</div>
    </div>
  `;
}

function renderOffBooksToolButton(
  locale: AppLocale,
  play: PlayState,
  currentTool: OffBooksToolId | null,
  toolId: OffBooksToolId | null,
  variant: "primary" | "compact" = "primary",
): string {
  const selected = currentTool === toolId;
  if (toolId === null) {
    if (variant === "compact") {
      return `
        <button
          type="button"
          class="off-books-view__tool-btn off-books-review-tools__aux-btn${selected ? " off-books-view__tool-btn--selected" : ""}"
          data-action="off-books-choose-tool"
          data-tool-id=""
        >
          <span class="off-books-review-tools__aux-title">${escapeHtml(tr(locale, "offBooksToolNoneTitle"))}</span>
          <span class="off-books-review-tools__aux-cost">${escapeHtml(tr(locale, "offBooksToolNoneCost"))}</span>
        </button>
      `;
    }

    return `
      <button
        type="button"
        class="off-books-view__tool-btn off-books-review-tools__card${selected ? " off-books-view__tool-btn--selected" : ""}"
        data-action="off-books-choose-tool"
        data-tool-id=""
      >
        <span class="off-books-view__tool-title">${escapeHtml(tr(locale, "offBooksToolNoneTitle"))}</span>
        <span class="off-books-view__tool-effect">${escapeHtml(tr(locale, "offBooksToolNoneEffect"))}</span>
        <span class="off-books-view__tool-cost">${escapeHtml(tr(locale, "offBooksToolNoneCost"))}</span>
      </button>
    `;
  }

  const tool = OFF_BOOKS_TOOLS[toolId];
  const locked = !selected && play.scratchTotal + play.blackjackRailChips < tool.cost;
  const copyKeys = offBooksToolCopyKeys(toolId);
  if (variant === "compact") {
    return `
      <button
        type="button"
        class="off-books-view__tool-btn off-books-review-tools__aux-btn${selected ? " off-books-view__tool-btn--selected" : ""}"
        data-action="off-books-choose-tool"
        data-tool-id="${toolId}"
        ${locked ? "disabled" : ""}
      >
        <span class="off-books-review-tools__aux-title">${escapeHtml(tr(locale, copyKeys.title))}</span>
        <span class="off-books-review-tools__aux-cost">${escapeHtml(tr(locale, copyKeys.cost))}</span>
      </button>
    `;
  }

  return `
    <button
      type="button"
      class="off-books-view__tool-btn off-books-review-tools__card${selected ? " off-books-view__tool-btn--selected" : ""}"
      data-action="off-books-choose-tool"
      data-tool-id="${toolId}"
      ${locked ? "disabled" : ""}
    >
      <span class="off-books-review-tools__icon" aria-hidden="true">${renderOffBooksToolArt(toolId)}</span>
      <span class="off-books-view__tool-title">${escapeHtml(tr(locale, copyKeys.title))}</span>
      <span class="off-books-view__tool-effect">${escapeHtml(tr(locale, copyKeys.effect))}</span>
      <span class="off-books-view__tool-cost">${escapeHtml(tr(locale, copyKeys.cost))}</span>
      ${locked ? `<span class="off-books-view__tool-lock">${escapeHtml(tr(locale, "offBooksToolLockedNoCash"))}</span>` : ""}
    </button>
  `;
}

function renderOffBooksReview(play: PlayState, locale: AppLocale, _balanceLine: string): string {
  const selected = play.offBooksBoard?.jobs.find((job) => job.id === play.offBooksBoard?.selectedId) ?? play.offBooksJob;
  if (!selected) {
    return renderOffBooksBoard(play, locale);
  }

  const toolId = play.offBooksBoard?.tool ?? null;
  const adjusted = toolId ? applyToolToJob(selected, toolId) : selected;
  const selectedIndex = play.offBooksBoard?.jobs.findIndex((job) => job.id === selected.id) ?? -1;
  const displayCopy = resolveOffBooksBoardDisplayCopy(locale, selectedIndex, selected.title, selected.description);

  return `
    <div class="view off-books-view off-books-view--review">
      <section class="off-books-review-stage">
        <header class="off-books-review-stage__header">
          <p class="off-books-review-stage__eyebrow">${escapeHtml(tr(locale, "offBooksReviewHeading"))}</p>
        </header>
        <article class="off-books-view__review off-books-review-sheet">
          <div class="off-books-review-sheet__content">
            <div class="off-books-review-sheet__headline">
              <h2 class="off-books-view__title off-books-review-sheet__title">${escapeHtml(displayCopy.title)}</h2>
              <p class="off-books-view__body off-books-review-sheet__body">${escapeHtml(displayCopy.description)}</p>
            </div>
            <div class="off-books-review-sheet__divider" aria-hidden="true"></div>
            ${renderOffBooksOddsBar(adjusted, locale)}
            <div class="off-books-review-sheet__divider" aria-hidden="true"></div>
            <div class="off-books-review-sheet__stakes">
              <div class="off-books-review-sheet__stake off-books-review-sheet__stake--reward">
                <span>${escapeHtml(tr(locale, "offBooksRewardLabel"))}</span>
                <strong>${escapeHtml(formatMoney(adjusted.reward))}</strong>
              </div>
              <div class="off-books-review-sheet__stake off-books-review-sheet__stake--penalty">
                <span>${escapeHtml(tr(locale, "offBooksPenaltyLabel"))}</span>
                <strong>${escapeHtml(formatOffBooksPenalty(adjusted.bustPenalty ?? 0))}</strong>
              </div>
            </div>
          </div>
        </article>
        <section class="off-books-review-tools">
          <div class="off-books-review-tools__header">
            <h3>${escapeHtml(tr(locale, "offBooksToolsHeading"))}</h3>
          </div>
          <div class="off-books-view__tool-row off-books-review-tools__rail">
            ${renderOffBooksToolButton(locale, play, toolId, "fixer")}
            ${renderOffBooksToolButton(locale, play, toolId, "lookout")}
            ${renderOffBooksToolButton(locale, play, toolId, "plates")}
            ${renderOffBooksToolButton(locale, play, toolId, null)}
          </div>
        </section>
        <div class="off-books-view__footer off-books-review-actions">
          <button type="button" class="main-cta off-books-review-actions__accept" data-action="off-books-run">${escapeHtml(tr(locale, "offBooksAcceptCta"))}</button>
          <button type="button" class="secondary-cta off-books-review-actions__back" data-action="off-books-back-board">${escapeHtml(tr(locale, "offBooksReviewBack"))}</button>
        </div>
      </section>
    </div>
  `;
}

function renderOffBooksSettled(play: PlayState, locale: AppLocale): string {
  const settlement = play.offBooksLastSettlement;
  if (!settlement) {
    return renderOffBooksBoard(play, locale);
  }

  const headlineKey =
    settlement.result === "success"
      ? "offBooksResultSuccess"
      : settlement.result === "partial"
        ? "offBooksResultPartial"
        : "offBooksResultFail";
  const resultClass =
    settlement.result === "success"
      ? " off-books-view__result-card--success"
      : settlement.result === "partial"
        ? " off-books-view__result-card--partial"
        : " off-books-view__result-card--fail";
  const accent =
    settlement.result === "success"
      ? `<div class="off-books-view__stamp">${escapeHtml(tr(locale, "offBooksResultSuccess"))}</div>`
      : settlement.result === "fail"
        ? `<div class="off-books-view__torn" aria-hidden="true"></div>`
        : "";
  const partialNote =
    settlement.result === "partial"
      ? `<p class="off-books-view__partial-note">${escapeHtml(tr(locale, "offBooksPartialSubline"))}</p>`
      : "";
  const penaltyLine =
    settlement.penaltyCharged > 0
      ? `<p class="off-books-view__penalty-line">${escapeHtml(
          interpolate(tr(locale, "offBooksBustPenaltyLine"), { amount: formatMoney(settlement.penaltyCharged) }),
        )}</p>`
      : "";
  return `
    <div class="view off-books-view">
      <header class="off-books-view__header">
        <p class="off-books-view__eyebrow">${escapeHtml(tr(locale, "offBooksEyebrow"))}</p>
      </header>
      <section class="off-books-view__result-card${resultClass}">
        ${accent}
        <h2 class="off-books-view__result-head">${escapeHtml(tr(locale, headlineKey))}</h2>
        <p class="off-books-view__payout">${escapeHtml(
          interpolate(tr(locale, "offBooksRewardLine"), { amount: formatMoney(settlement.reward) }),
        )}</p>
        <p class="off-books-view__balance">${escapeHtml(
          interpolate(tr(locale, "offBooksBalanceLine"), { amount: formatMoney(settlement.newBalance) }),
        )}</p>
        ${partialNote}
        ${penaltyLine}
      </section>
      <div class="off-books-view__footer cta-stack">
        <button type="button" class="main-cta" data-action="off-books-another">${escapeHtml(tr(locale, "offBooksAnother"))}</button>
        <button type="button" class="secondary-cta" data-action="off-books-done">${escapeHtml(tr(locale, "offBooksDone"))}</button>
      </div>
    </div>
  `;
}

function renderOffBooksView(play: PlayState, locale: AppLocale): string {
  const balanceBefore = play.scratchTotal + play.blackjackRailChips;
  const balanceLine = interpolate(tr(locale, "offBooksBalanceLine"), { amount: formatMoney(balanceBefore) });

  switch (play.offBooksPhase) {
    case "board":
      return renderOffBooksBoard(play, locale);
    case "review":
      return renderOffBooksReview(play, locale, balanceLine);
    case "settled":
      return renderOffBooksSettled(play, locale);
    default:
      return renderOffBooksBoard(play, locale);
  }
}

export function renderPlayView(play: PlayState, live: LiveDataState, locale: AppLocale): string {
  const gameplayReady = live.authStatus === "ready";

  switch (play.stage) {
    case "intro":
      return `
        <div class="view intro-view">
          <div class="portrait portrait--yoyo">
            <div class="portrait__glow"></div>
            <div class="portrait__animal">🐺</div>
          </div>
          <article class="quote-card">
            <p class="quote-card__top">${interpolate(tr(locale, "introTopLine"), {
              m: `<span class="money-accent">${formatMoney(STARTING_INTRO_CASH)}</span>`,
            })}</p>
            <p class="quote-card__kicker">${tr(locale, "introKicker")}</p>
            <p class="quote-card__line">${tr(locale, "introQuote")}</p>
          </article>
          ${renderLiveEngineCard(live, locale)}
          <button class="main-cta" data-action="start-run"${gameplayReady ? "" : " disabled"}>
            <span class="main-cta__icon">${iconPlay()}</span>
            <span>${tr(locale, "playCtaPlay")}</span>
          </button>
        </div>
      `;

    case "ticket":
    case "decision":
    case "ticket-final":
      if (play.scratchLottery) {
        return renderScratchLotteryTicket(play, live, locale);
      }
      return `
        <div class="view ticket-view">
          <div class="ticket-view__phaser" data-phaser-host="ticket" aria-hidden="true"></div>
          <article class="ticket-card">
            <div class="ticket-odds-hint" tabindex="0" aria-label="${escapeHtml(tr(locale, "ticketOddsAria"))}">
              <span class="ticket-odds-hint__label">${tr(locale, "ticketOddsLabel")}</span>
              <aside class="ticket-odds ticket-odds--popover">
                ${renderTicketOddsPanel(play, locale)}
              </aside>
            </div>
            <div class="ticket-card__layout">
              <div class="ticket-face">
                <div class="ticket-card__eyebrow">${escapeHtml(tr(locale, "ticketEyebrow"))}</div>
                <div class="ticket-card__title">${tr(locale, "ticketTitle")}</div>
                <div class="ticket-scene">
                  <div class="ticket-scene__sun"></div>
                  <div class="ticket-scene__hill ticket-scene__hill--back"></div>
                  <div class="ticket-scene__hill ticket-scene__hill--front"></div>
                  <div class="ticket-scene__cloud ticket-scene__cloud--one"></div>
                  <div class="ticket-scene__cloud ticket-scene__cloud--two"></div>
                  <span class="ticket-scene__badge">${renderTicketSceneBadge(play, locale)}</span>
                </div>
                <div class="ticket-grid-wrap">
                  <div class="ticket-grid">
                    ${play.slots.map((slot) => renderScratchSlot(slot, play.stage, locale)).join("")}
                  </div>
                  ${renderScratchBoard(play, locale)}
                </div>
                <p class="ticket-card__footer">${renderScratchFooter(play, locale)}</p>
              </div>
            </div>
          </article>
          ${
            play.stage === "decision"
              ? `
                <div class="cta-stack">
                  <button class="main-cta main-cta--continue" data-action="continue-ticket">
                    <span>${tr(locale, "ctaContinue")}</span>
                    <small>${trContinueLine(locale, play.continueLineIndex)}</small>
                  </button>
                  <button class="secondary-cta" data-action="cash-out">
                    <span>${tr(locale, "ctaCashOut")}</span>
                    <small>${tr(locale, "cashOutSub")}</small>
                  </button>
                </div>
              `
              : ""
          }
        </div>
      `;

    case "bust": {
      const loan = play.bossLoan;
      const borrowAmount = 100;
      const repayPreview = computeBossLoanRepay(borrowAmount);
      const bossLoanBlock =
        loan?.isActive === true
          ? `<p class="boss-loan-owe">${escapeHtml(interpolate(tr(locale, "bossLoanOweLine"), { repay: formatMoney(loan.repayAmount) }))}</p>`
          : play.scratchTotal === 0
            ? `<aside class="boss-loan-card">
            <p class="boss-loan-card__flavor">${escapeHtml(tr(locale, "bossLoanFlavor"))}</p>
            <button type="button" class="secondary-cta boss-loan-card__cta" data-action="boss-loan" data-loan-amount="${borrowAmount}" aria-label="${escapeHtml(interpolate(tr(locale, "bossLoanRepayHint"), { repay: formatMoney(repayPreview) }))}">
              <span>${escapeHtml(interpolate(tr(locale, "bossLoanCta"), { borrow: formatMoney(borrowAmount) }))}</span>
              <small>${escapeHtml(interpolate(tr(locale, "bossLoanRepayHint"), { repay: formatMoney(repayPreview) }))}</small>
            </button>
          </aside>`
            : "";
      return `
        <div class="view result-view result-view--bust">
          <div class="result-title">${tr(locale, "resultBustTitle")}</div>
          <article class="result-card">
            <p>${tr(locale, "lastEndingBust")}</p>
          </article>
          ${bossLoanBlock}
          <button class="main-cta" data-action="play-again">
            <span class="main-cta__icon">${iconRefresh()}</span>
            <span>${tr(locale, "resultPlayAgain")}</span>
          </button>
        </div>
      `;
    }

    case "ticket-win":
      return `
        <div class="view result-view result-view--win">
          <div class="result-chip">${tr(locale, "resultWinChip")}</div>
          <div class="result-total">${formatMoney(play.scratchTotal)}</div>
          <article class="result-card">
            <h2>${tr(locale, "jackpotTitle")}</h2>
            <p>${tr(locale, "lastEndingJackpot")}</p>
          </article>
          <div class="cta-stack">
            <button class="main-cta" data-action="face-blackjack">
              <span>${tr(locale, "resultPlayBlackjack")}</span>
              <small>${tr(locale, "resultPlayBlackjackSub")}</small>
            </button>
            <button class="secondary-cta" data-action="cash-out">
              <span>${tr(locale, "resultBankIt")}</span>
              <small>${tr(locale, "cashOutSub")}</small>
            </button>
          </div>
        </div>
      `;

    case "walk-away":
      return `
        <div class="view result-view result-view--leave">
          <div class="result-title">${tr(locale, "resultWalkTitle")}</div>
          <article class="result-card">
            <p>${tr(locale, "lastEndingWalkAwayMoney")}</p>
          </article>
          <div class="cta-stack">
            <button class="main-cta" data-action="play-again">
              <span class="main-cta__icon">${iconRefresh()}</span>
              <span>${tr(locale, "resultAnotherNight")}</span>
            </button>
            <button class="secondary-cta" data-action="face-blackjack">
              <span>${tr(locale, "resultGoInside")}</span>
              <small>${tr(locale, "resultGoInsideSub")}</small>
            </button>
          </div>
        </div>
      `;

    case "spill-job": {
      return renderSpillJobCupsView(play, locale);
    }

    case "blackjack":
      return renderBlackjackView(play, live, locale);

    case "off-books":
      return renderOffBooksView(play, locale);
  }
}

function renderBlackjackBuyInModal(play: PlayState, locale: AppLocale): string {
  const tableId = play.blackjackSelectedTableId;
  if (!tableId) {
    return "";
  }

  const spec = findBlackjackLobbyTable(play, tableId);
  if (!spec) {
    return "";
  }
  let coverPreview = spec.entryFee;
  if (spec.fateCompBypassesCover && play.blackjackFatePasses > 0 && spec.entryFee > 0) {
    coverPreview = 0;
  }

  const debitPreview = coverPreview + play.blackjackPendingBuyIn;
  const pendingOk =
    play.blackjackPendingBuyIn >= spec.minBuyIn &&
    play.blackjackPendingBuyIn <= spec.maxBuyIn &&
    play.scratchTotal >= debitPreview;

  const playablePreview = Math.max(0, play.scratchTotal - coverPreview);
  const headline = trBlackjackHallModalTitle(locale, spec.id);
  const vaultLevel = trBlackjackBuyinVaultLevel(locale, spec.id);
  const panelThemeClass = blackjackBuyinSheetThemeClass(spec.id);

  return `
    <div class="bj-modal" role="dialog" aria-modal="true" aria-labelledby="bj-buyin-title">
      <button type="button" class="bj-modal__backdrop" data-action="bj-cancel-seat" aria-label="${escapeHtml(tr(locale, "bjModalClose"))}"></button>
      <div class="bj-modal__panel bj-buyin-sheet ${panelThemeClass}">
        <button
          type="button"
          class="bj-buyin-sheet__close"
          data-action="bj-cancel-seat"
          aria-label="${escapeHtml(tr(locale, "bjModalClose"))}"
        >×</button>
        <h2 class="bj-checkout-title" id="bj-buyin-title">${escapeHtml(headline)}</h2>
        <div class="bj-buyin-sheet__metaRows">
          <p class="bj-buyin-sheet__metaLine">
            <span>${tr(locale, "bjBuyinVaultLevel")}:</span>
            <strong>${vaultLevel}</strong>
          </p>
          <p class="bj-buyin-sheet__metaLine">
            <span>${tr(locale, "bjBuyinPlayableBalance")}:</span>
            <strong>${formatMoney(playablePreview)}</strong>
          </p>
        </div>

        <div class="bj-checkout-grid">
          <div class="bj-buyin-sheet__stat">
            <span class="bj-checkout-label">${tr(locale, "bjBuyinMin")}</span>
            <strong class="bj-checkout-strong">${formatMoney(spec.minBuyIn)}</strong>
          </div>
          <div class="bj-buyin-sheet__stat">
            <span class="bj-checkout-label">${tr(locale, "bjBuyinMax")}</span>
            <strong class="bj-checkout-strong">${formatMoney(spec.maxBuyIn)}</strong>
          </div>
          <div class="bj-buyin-sheet__stat">
            <span class="bj-checkout-label">${tr(locale, "bjBuyinTableLimit")}</span>
            <strong class="bj-checkout-strong">${formatMoney(spec.maxBet)}</strong>
          </div>
        </div>

        <div class="bj-buyin-sheet__amountPanel">
          <span class="bj-buyin-sheet__amountLabel">${tr(locale, "bjBuyinAmount")}</span>
          <strong class="bj-buyin-sheet__amountValue">${formatMoney(play.blackjackPendingBuyIn)}</strong>
        </div>

        <div class="bj-chip-panel">
          <button type="button" class="bj-chip-btn" data-action="bj-buyin-delta" data-delta="-10">−10</button>
          <button type="button" class="bj-chip-btn" data-action="bj-buyin-delta" data-delta="-5">−5</button>
          <button type="button" class="bj-chip-btn" data-action="bj-buyin-delta" data-delta="5">+5</button>
          <button type="button" class="bj-chip-btn bj-chip-btn--accent" data-action="bj-buyin-max">${tr(locale, "bjChipMaxBuy")}</button>
        </div>
        <div class="bj-buyin-sheet__divider" aria-hidden="true"></div>

        <div class="bj-buyin-sheet__ctaRow">
          <button type="button" class="bj-buyin-sheet__cta bj-buyin-sheet__cta--back" data-action="bj-cancel-seat">${tr(locale, "bjBack")}</button>
          <button type="button" class="bj-buyin-sheet__cta bj-buyin-sheet__cta--confirm"${pendingOk ? "" : " disabled"} data-action="bj-confirm-seat">${tr(locale, "bjPaySit")}</button>
        </div>
      </div>
    </div>
  `;
}

function renderBlackjackHall(play: PlayState, locale: AppLocale): string {
  const rows = BLACKJACK_HALL_ROWS.map((row) => renderBlackjackHallRow(play, locale, row)).join("");

  const buyInModal = play.blackjackVenuePhase === "entry_check" ? renderBlackjackBuyInModal(play, locale) : "";

  return `
    <div class="view blackjack-view blackjack-view--hall">
      <div class="bj-hall__phaser" data-phaser-host="blackjack-hall" aria-hidden="true"></div>
      <section class="bj-lounge-banner" style="--bj-lounge-banner-art:url('${toelLoungeCardBg}')" aria-label="${escapeHtml(
        tr(locale, "bjHallBannerTitle"),
      )}">
        <div class="bj-lounge-banner__art" aria-hidden="true"></div>
        <div class="bj-lounge-banner__copy">
          <h2>${escapeHtml(tr(locale, "bjHallBannerTitle"))}</h2>
          <p>${escapeHtml(tr(locale, "bjHallBannerBody"))}</p>
        </div>
      </section>
      <section class="bj-lounge-table-list">${rows}</section>
      <section class="bj-lounge-rules" aria-label="${escapeHtml(tr(locale, "bjHallRulesAria"))}">
        <div class="bj-lounge-rules__cell">
          <span>${escapeHtml(tr(locale, "bjHallRuleDecks"))}</span>
          <strong>6</strong>
        </div>
        <div class="bj-lounge-rules__cell">
          <span>${escapeHtml(tr(locale, "bjHallRulePayout"))}</span>
          <strong>3 : 2</strong>
        </div>
        <div class="bj-lounge-rules__cell">
          <span>${escapeHtml(tr(locale, "bjHallRuleSurrender"))}</span>
          <strong>${escapeHtml(tr(locale, "bjHallRuleYes"))}</strong>
        </div>
        <div class="bj-lounge-rules__cell">
          <span>${escapeHtml(tr(locale, "bjHallRuleInsurance"))}</span>
          <strong>${escapeHtml(tr(locale, "bjHallRuleYes"))}</strong>
        </div>
      </section>
    </div>
    ${buyInModal}
  `;
}

function renderBlackjackHallRow(
  play: PlayState,
  locale: AppLocale,
  row: BlackjackHallRowView,
): string {
  const spec = row.tableId ? play.blackjackLobbyTables.find((table) => table.id === row.tableId) : null;
  const canSit = spec?.canAfford ?? false;
  const disabledAttr = canSit && row.tableId ? "" : " disabled";
  const actionAttrs = row.tableId
    ? `data-action="bj-select-table" data-table="${escapeHtml(row.tableId)}"`
    : 'data-action="noop"';

  return `
    <article class="bj-lounge-row bj-lounge-row--${row.theme}${canSit ? "" : " bj-lounge-row--locked"}">
      <div class="bj-lounge-row__copy">
        <h3>${escapeHtml(tr(locale, row.titleKey))}</h3>
        <p>${escapeHtml(tr(locale, row.bodyKey))}</p>
      </div>
      <div class="bj-lounge-row__counts" aria-hidden="true">
        <span>${escapeHtml(row.counts[0])}</span>
        <span>${escapeHtml(row.counts[1])}</span>
      </div>
      <button type="button" class="bj-lounge-row__cta"${disabledAttr} ${actionAttrs}>
        ${escapeHtml(tr(locale, "bjSit"))}
      </button>
    </article>
  `;
}

/** `#/play/blackjack/table` — single-screen felt: header, dealer/player rows around a status rail, action footer. */
function renderBlackjackTable(play: PlayState, locale: AppLocale): string {
  const phase = play.blackjackPhase;
  const rail = play.blackjackRailChips;
  const staging = play.blackjackStagingBet;
  const stake = play.rexStake;
  const table = findBlackjackLobbyTable(play, play.blackjackSeatedTableId);
  const dealerLine = formatDealerScore(play, locale);
  const playerLine = formatPlayerScore(play, locale);
  const opponent = getBlackjackOpponentDisplay(play, locale);

  const canDeal =
    Boolean(table) &&
    phase === "betting" &&
    Boolean(
      table &&
        staging >= table.minBet &&
        staging <= Math.min(rail, table.maxBet) &&
        rail >= table.minBet,
    );
  const disableDouble =
    phase !== "player" ||
    play.blackjackDoubled ||
    play.yoyoCards.length !== 2 ||
    rail < play.rexStake ||
    !table;

  const resultClass = phase === "result" ? " bj-table--result" : "";
  const tableTitle = table != null ? trBlackjackTableHeadline(locale, table.id) : tr(locale, "bjDealer");
  const tableLimits =
    table != null
      ? `${tr(locale, "bjBuyinMin")} ${formatMoney(table.minBet)} - ${tr(locale, "bjBuyinMax")} ${formatMoney(table.maxBet)}`
      : "";

  const stagingLabel = phase === "betting" ? tr(locale, "bjStaging") : tr(locale, "bjWager");
  const stagingValue =
    phase === "betting"
      ? table && staging >= table.minBet
        ? formatMoney(staging)
        : tr(locale, "bjDash")
      : `${formatMoney(stake)}${play.blackjackDoubled ? " ×2" : ""}`;

  return `
    <div
      class="view bj-table${resultClass}"
      style="--bj-table-chip-idle:url('${blackjackTableMoney1}');--bj-table-chip-active:url('${blackjackTableMoney2}');"
    >
      <section class="bj-table__stage" data-bj-phase="${phase}">
        <header class="bj-table__hero">
          <div class="bj-table__hero-main">
            <span class="bj-table__phase-pill">${escapeHtml(blackjackPhaseCopy(phase, locale))}</span>
            <div class="bj-table__hero-copy">
              <h2>${escapeHtml(tableTitle)}</h2>
              ${tableLimits !== "" ? `<p>${escapeHtml(tableLimits)}</p>` : ""}
            </div>
          </div>
          <aside class="bj-table__opponent">
            <div class="bj-table__opponent-copy">
              <strong>${escapeHtml(opponent.name)}</strong>
              ${opponent.subtitle !== "" ? `<span>${escapeHtml(opponent.subtitle)}</span>` : ""}
            </div>
            <div class="bj-table__opponent-avatar" aria-hidden="true">
              <span>${escapeHtml(opponent.portrait)}</span>
            </div>
            <div class="bj-table__speech">${escapeHtml(trRexSpeech(locale, play))}</div>
          </aside>
        </header>

        <div class="bj-table__surface">
          <article class="bj-seat-panel bj-seat-panel--dealer">
            <div class="bj-seat-panel__table bj-seat-panel__table--dealer">
              <span class="bj-seat-panel__name">${escapeHtml(opponent.name)}</span>
              <div class="bj-seat-panel__cards bj-seat-panel__cards--dealer">
                ${renderBlackjackHand("dealer", play.rexCards)}
              </div>
              <span class="bj-seat-panel__score bj-seat-panel__score--dealer">${escapeHtml(dealerLine)}</span>
            </div>
          </article>

          <article class="bj-seat-panel bj-seat-panel--player">
            <div class="bj-seat-panel__table bj-seat-panel__table--player">
              <span class="bj-seat-panel__turn">${escapeHtml(tr(locale, "bjPhasePlayer"))}</span>
              <div class="bj-seat-panel__betbox">
                <span>${escapeHtml(stagingLabel)}</span>
                <strong>${escapeHtml(stagingValue)}</strong>
              </div>
              <div class="bj-seat-panel__cards bj-seat-panel__cards--player">
                ${renderBlackjackHand("player", play.yoyoCards)}
              </div>
              <span class="bj-seat-panel__score bj-seat-panel__score--player">${escapeHtml(playerLine)}</span>
            </div>
          </article>
        </div>
      </section>

      ${renderBlackjackBetChips(play, table, phase)}

      <footer class="bj-table__actions">
        ${renderBlackjackActions(play, table, { canDeal, disableDouble }, locale)}
      </footer>
    </div>
  `;
}

function renderBlackjackView(play: PlayState, live: LiveDataState, locale: AppLocale): string {
  if (play.blackjackVenuePhase !== "seated") {
    return renderBlackjackHall(play, locale);
  }

  return renderBlackjackTable(play, locale);
}

function blackjackPhaseCopy(phase: PlayState["blackjackPhase"], locale: AppLocale): string {
  switch (phase) {
    case "betting":
      return tr(locale, "bjPhaseBetting");
    case "dealing":
      return tr(locale, "bjPhaseBetting");
    case "player":
      return tr(locale, "bjPhasePlayer");
    case "player_turns":
      return tr(locale, "bjPhasePlayer");
    case "dealer":
      return tr(locale, "bjPhaseDealer");
    case "result":
      return tr(locale, "bjPhaseResult");
  }
}

function formatDealerScore(play: PlayState, locale: AppLocale): string {
  if (play.rexCards.length === 0) {
    return tr(locale, "bjDash");
  }
  if (play.blackjackPhase === "player") {
    const visible = analyzeHandVisible(play.rexCards);
    if (!visible) {
      return tr(locale, "bjDash");
    }
    return visible.soft
      ? interpolate(tr(locale, "bjScoreSoft"), { n: visible.total })
      : `${visible.total}`;
  }
  const full = analyzeHand(play.rexCards);
  if (full.bust) {
    return interpolate(tr(locale, "bjScoreBust"), { n: full.total });
  }
  return full.soft ? interpolate(tr(locale, "bjScoreSoft"), { n: full.total }) : `${full.total}`;
}

function formatPlayerScore(play: PlayState, locale: AppLocale): string {
  if (play.yoyoCards.length === 0) {
    return tr(locale, "bjDash");
  }
  const hand = analyzeHand(play.yoyoCards);
  if (hand.bust) {
    return interpolate(tr(locale, "bjScoreBust"), { n: hand.total });
  }
  if (isNaturalBlackjack(play.yoyoCards)) {
    return interpolate(tr(locale, "bjScoreNatural"), { n: hand.total });
  }
  return hand.soft ? interpolate(tr(locale, "bjScoreSoft"), { n: hand.total }) : `${hand.total}`;
}

function renderBlackjackActions(
  play: PlayState,
  table: BlackjackLobbyTableView | undefined,
  opts: { canDeal: boolean; disableDouble: boolean },
  locale: AppLocale,
): string {
  const phase = play.blackjackPhase;
  const minBet = table?.minBet ?? 5;
  if (phase === "betting") {
    return `
      <div class="bj-table__action-strip bj-table__action-strip--dual">
        <button type="button" class="bj-table__action bj-table__action--leave" data-action="blackjack-walk-away">${tr(locale, "bjLeave")}</button>
        <button type="button" class="bj-table__action bj-table__action--deal"${opts.canDeal ? "" : " disabled"} data-action="blackjack-deal">${tr(locale, "bjDeal")}</button>
      </div>
      <p class="bj-table__action-note">${interpolate(tr(locale, "bjTableCaptionBetting"), { m: formatMoney(minBet) })}</p>
    `;
  }
  if (phase === "player") {
    const doubleAmount = play.rexStake > 0 ? formatMoney(play.rexStake * 2) : "";
    return `
      <div class="bj-table__action-strip bj-table__action-strip--quad">
        <button type="button" class="bj-table__action bj-table__action--leave" data-action="blackjack-walk-away">${tr(locale, "bjLeave")}</button>
        <button type="button" class="bj-table__action bj-table__action--hit" data-action="blackjack-hit">${tr(locale, "bjHit")}</button>
        <button type="button" class="bj-table__action bj-table__action--stand" data-action="blackjack-stand">${tr(locale, "bjStand")}</button>
        <button type="button" class="bj-table__action bj-table__action--double"${opts.disableDouble ? " disabled" : ""} data-action="blackjack-double">
          <span>${tr(locale, "bjDouble")}</span>
          ${doubleAmount !== "" ? `<small>${doubleAmount}</small>` : ""}
        </button>
      </div>
      <p class="bj-table__action-note">${tr(locale, "bjCaptionPlayer")}</p>
    `;
  }
  if (phase === "dealer" || phase === "player_turns") {
    return `<p class="bj-table__action-note bj-table__action-note--quiet">${tr(locale, "bjDealerDrawing")}</p>`;
  }

  const showMoons = play.blackjackDoubleOfferAvailable && play.blackjackLastNetGain > 0;
  const resultHtml = escapeHtml(formatBlackjackRoundResultDisplay(locale, play.blackjackRoundResult));

  return `
    <div class="bj-table__result-line">${resultHtml}</div>
    ${
      showMoons
        ? `<button type="button" class="bj-table__moon-risk" data-action="bj-moons-risk">${interpolate(tr(locale, "bjMoonRun"), {
            stake: formatMoney(play.blackjackLastNetGain),
          })}</button>`
        : ""
    }
    <div class="bj-table__result-actions">
      <button type="button" class="bj-table__action bj-table__action--deal" data-action="blackjack-next">
        <span>${tr(locale, "bjNextHand")}</span>
        <small>${tr(locale, "bjNextHandSub")}</small>
      </button>
      <div class="bj-table__action-strip bj-table__action-strip--dual">
        <button type="button" class="bj-table__action bj-table__action--stand" data-action="blackjack-walk-away">${tr(locale, "bjLeaveTable")}</button>
        <button type="button" class="bj-table__action bj-table__action--leave" data-action="bj-exit-venue">${tr(locale, "bjExitStreet")}</button>
      </div>
    </div>
  `;
}

function hashScratchVisualSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pickScratchPoolItem(pool: readonly string[], seed: string): string {
  return pool[hashScratchVisualSeed(seed) % pool.length]!;
}

function formatScratchDisplayId(cardId: string): string {
  const cleaned = cardId.replace(/[^a-z0-9]/gi, "").toUpperCase();
  if (cleaned.startsWith("SC") && cleaned.length >= 8) {
    return `#${cleaned.slice(0, 2)}-${cleaned.slice(2, 4)}-${cleaned.slice(4, 8)}`;
  }
  const fallback = hashScratchVisualSeed(cardId).toString(16).toUpperCase().padStart(8, "0");
  return `#SC-${fallback.slice(0, 2)}-${fallback.slice(2, 6)}`;
}

function scratchRevealProgressCount(ratio: number): number {
  const clamped = Math.max(0, Math.min(1, ratio / 0.25));
  return Math.min(SCRATCH_PANEL_COUNT, Math.floor(clamped * SCRATCH_PANEL_COUNT));
}

function buildScratchRevealTiles(
  activeCard: ScratchLotteryActiveCard,
  locale: AppLocale,
): ScratchRevealTileView[] {
  const counts = new Map<string, number>();
  activeCard.panelSymbols.forEach((panel) => {
    counts.set(panel.kind, (counts.get(panel.kind) ?? 0) + 1);
  });

  const winningKind =
    ([...counts.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] ?? activeCard.panelSymbols[0]?.kind ?? "coin") as keyof typeof SCRATCH_SYMBOL_ICON_POOL;

  const winningIndices = activeCard.panelSymbols
    .map((panel, index) => (panel.kind === winningKind ? index : -1))
    .filter((index) => index >= 0);

  const tiles: ScratchRevealTileView[] = activeCard.panelSymbols.map((panel, index) => ({
    iconSrc: pickScratchPoolItem(
      SCRATCH_SYMBOL_ICON_POOL[panel.kind],
      `${activeCard.cardId}:${panel.kind}:${index}:symbol`,
    ),
    subtitle: "",
    title: "",
    tone: "neutral",
  }));

  if (activeCard.outcome?.kind === "win") {
    const payoutIndex = winningIndices[0] ?? 0;
    tiles[payoutIndex] = {
      iconSrc: null,
      subtitle: tr(locale, "scratchTilePayout"),
      title: formatMoney(activeCard.outcome.payoutCoins),
      tone: "cash",
    };

    winningIndices.slice(1).forEach((index, offset) => {
      const iconPool = offset % 2 === 0 ? SCRATCH_POSITIVE_ICON_POOL : SCRATCH_SYMBOL_ICON_POOL[winningKind];
      tiles[index] = {
        iconSrc: pickScratchPoolItem(iconPool, `${activeCard.cardId}:win:${index}`),
        subtitle: offset === 0 ? tr(locale, "scratchTileWin") : "",
        title: "",
        tone: "neutral",
      };
    });
  } else if (activeCard.outcome?.kind === "bonus") {
    const bonusIndex = winningIndices[0] ?? 0;
    tiles[bonusIndex] = {
      iconSrc: scratchIcon1,
      subtitle: tr(locale, "scratchTileTryAgain"),
      title: tr(locale, "scratchTileBonus"),
      tone: "bonus",
    };

    winningIndices.slice(1).forEach((index, offset) => {
      const iconPool = offset % 2 === 0 ? SCRATCH_POSITIVE_ICON_POOL : SCRATCH_SYMBOL_ICON_POOL[winningKind];
      tiles[index] = {
        iconSrc: pickScratchPoolItem(iconPool, `${activeCard.cardId}:bonus:${index}`),
        subtitle: "",
        title: "",
        tone: "neutral",
      };
    });
  } else {
    const dangerSlots = [0, 2, 4]
      .map((slotIndex) => slotIndex % Math.max(1, activeCard.panelSymbols.length))
      .filter((value, index, array) => array.indexOf(value) === index);

    if (dangerSlots.length > 0) {
      const primary = dangerSlots[0]!;
      tiles[primary] = {
        iconSrc: scratchIcon12,
        subtitle: "",
        title: tr(locale, "scratchTileTryAgain"),
        tone: "danger",
      };
    }

    dangerSlots.slice(1).forEach((index) => {
      tiles[index] = {
        iconSrc: pickScratchPoolItem(SCRATCH_NEGATIVE_ICON_POOL, `${activeCard.cardId}:lose:${index}`),
        subtitle: "",
        title: "",
        tone: "danger",
      };
    });
  }

  return tiles.map((tile, index) => {
    if (tile.iconSrc || tile.title || tile.subtitle) {
      return tile;
    }
    const outcomePool = activeCard.outcome?.kind === "lose" ? SCRATCH_NEGATIVE_ICON_POOL : SCRATCH_POSITIVE_ICON_POOL;
    return {
      iconSrc: pickScratchPoolItem(outcomePool, `${activeCard.cardId}:fill:${index}`),
      subtitle: "",
      title: "",
      tone: activeCard.outcome?.kind === "lose" ? "danger" : "neutral",
    };
  });
}

function renderScratchLotteryTicket(
  play: PlayState,
  live: LiveDataState,
  locale: AppLocale,
): string {
  const sl = play.scratchLottery!;
  const catalog = getScratchSkuCatalog(locale);
  const shopInteractive = sl.phase === "shop";
  const requiresLiveSession = !live.appToken;
  const showScratch = Boolean(sl.activeCard);
  const showScratchCanvas =
    Boolean(sl.activeCard) &&
    (sl.phase === "card_ready" || sl.phase === "scratching" || sl.phase === "reveal_pending");
  const showResult = sl.phase === "result" || sl.phase === "settlement";
  const progressPct = showResult ? 100 : Math.min(100, (sl.scratchRatio / 0.25) * 100);
  const revealCount = showResult ? SCRATCH_PANEL_COUNT : scratchRevealProgressCount(sl.scratchRatio);
  const currentSku = sl.activeCard?.sku ?? sl.selectedSku;

  const rows = catalog
    .map((row) => {
      const selected = shopInteractive && currentSku === row.sku;
      const broke = sl.coins < row.price;
      const rowDisabled = !shopInteractive;
      const badge =
        shopInteractive && row.sku === "risky"
          ? `<span class="scratch-bar-ticket__badge">${escapeHtml(tr(locale, "scratchSkuRiskyBadge"))}</span>`
          : "";
      return `
      <button
        type="button"
        class="scratch-shop-row scratch-shop-row--${row.sku}${selected ? " scratch-shop-row--selected" : ""}${
          broke ? " scratch-shop-row--broke" : ""
        }${rowDisabled ? " scratch-shop-row--locked" : ""}"
        data-action="select-scratch-sku"
        data-sku="${row.sku}"
        ${rowDisabled ? " disabled" : ""}
      >
        <span class="scratch-shop-row__copy">
          <span class="scratch-shop-row__title">${escapeHtml(row.label)}</span>
          <span class="scratch-shop-row__tag">${escapeHtml(row.tagline)}</span>
        </span>
        <span class="scratch-shop-row__price">${formatMoney(row.price)}</span>
        ${badge}
      </button>`;
    })
    .join("");

  const selectedPrice = sl.selectedSku ? getScratchSkuPrice(sl.selectedSku) : Number.POSITIVE_INFINITY;
  const canAfford = sl.selectedSku !== null && sl.coins >= selectedPrice && selectedPrice > 0;
  const canBuy = shopInteractive && canAfford && !requiresLiveSession;
  const warningMessage = requiresLiveSession
    ? tr(locale, "scratchNeedsLiveSession")
    : shopInteractive && sl.selectedSku !== null && !canAfford
      ? tr(locale, "scratchNotEnoughCoins")
      : "";

  const buyLabel =
    sl.phase === "purchase_pending"
      ? tr(locale, "scratchBuyPending")
      : shopInteractive
        ? tr(locale, "scratchBuySelected")
        : tr(locale, "scratchShopLockedBuy");

  const resultOutcome = sl.activeCard?.outcome;
  const scratchTiles = showScratch && sl.activeCard ? buildScratchRevealTiles(sl.activeCard, locale) : [];
  const scratchPanelsHtml = scratchTiles
    .map(
      (tile, index) => `
              <div
                class="scratch-reveal-tile scratch-reveal-tile--${tile.tone}"
                data-scratch-prize-panel="${index}"
              >
                <img class="scratch-reveal-tile__base" src="${scratchCardRemove}" alt="" decoding="async" />
                <div class="scratch-reveal-tile__content">
                  ${tile.iconSrc ? `<img class="scratch-reveal-tile__icon" src="${tile.iconSrc}" alt="" decoding="async" />` : ""}
                  ${tile.title !== "" ? `<span class="scratch-reveal-tile__title">${escapeHtml(tile.title)}</span>` : ""}
                  ${tile.subtitle !== "" ? `<span class="scratch-reveal-tile__subtitle">${escapeHtml(tile.subtitle)}</span>` : ""}
                </div>
              </div>`,
    )
    .join("");

  const outcomePanel =
    sl.activeCard && showResult && resultOutcome
      ? `
          <div class="scratch-card-board__result scratch-card-board__result--${resultOutcome.kind}">
            <div class="scratch-card-board__result-copy">
              <span class="scratch-card-board__result-tag">${escapeHtml(trScratchOutcomeLabel(locale, resultOutcome))}</span>
              <p>${escapeHtml(
                resultOutcome.kind === "lose"
                  ? tr(locale, "scratchResultLose")
                  : resultOutcome.kind === "bonus"
                    ? tr(locale, "scratchResultBonus")
                    : tr(locale, "scratchResultWin"),
              )}</p>
            </div>
            <div class="scratch-card-board__result-actions">
              <button
                type="button"
                class="scratch-card-board__cta scratch-card-board__cta--collect"
                data-action="settle-scratch-reward"
                ${sl.phase === "settlement" ? " disabled" : ""}
              >
                ${escapeHtml(sl.phase === "settlement" ? tr(locale, "scratchTileCollecting") : tr(locale, "scratchCollect"))}
              </button>
              <button type="button" class="scratch-card-board__cta scratch-card-board__cta--leave" data-action="go-intro">
                ${escapeHtml(tr(locale, "scratchLeaveBar"))}
              </button>
            </div>
          </div>
      `
      : "";

  const scratchPanel = showScratch
    ? `
        <section class="scratch-card-board">
          <div class="scratch-card-board__meta">
            <div class="scratch-card-board__meta-group scratch-card-board__meta-group--id">
              <span class="scratch-card-board__eyebrow">${escapeHtml(tr(locale, "scratchCardIdTitle"))}</span>
              <span class="scratch-card-board__value">${escapeHtml(formatScratchDisplayId(sl.activeCard!.cardId))}</span>
            </div>
            <div class="scratch-card-board__meta-group scratch-card-board__meta-group--progress">
              <span class="scratch-card-board__eyebrow">${escapeHtml(tr(locale, "scratchRevealProgressTitle"))}</span>
              <span class="scratch-card-board__value" data-scratch-lottery-progress-count>${revealCount} / ${SCRATCH_PANEL_COUNT}</span>
            </div>
          </div>
          <div class="scratch-card-board__progress">
            <div class="scratch-card-board__progress-fill" data-scratch-lottery-progress style="width:${progressPct}%"></div>
          </div>
          <div class="scratch-card-board__stack scratch-lottery-stack" data-scratch-lottery-stack>
            <div class="scratch-card-board__grid" data-scratch-prize-pattern>
                ${scratchPanelsHtml}
            </div>
            ${
              showScratchCanvas
                ? `<canvas class="scratch-card-board__canvas scratch-lottery__canvas" width="320" height="360" data-scratch-lottery-canvas data-scratch-cover-src="${scratchCardCover}" aria-label="${escapeHtml(
                    tr(locale, "scratchAriaStrip"),
                  )}"></canvas>`
                : ""
            }
          </div>
          ${outcomePanel}
        </section>
      `
    : "";

  const shopPanel = `
        <section class="scratch-shop-board${shopInteractive ? "" : " scratch-shop-board--locked"}" aria-label="${escapeHtml(
          tr(locale, "scratchTitle"),
        )}">
          <img class="scratch-shop-board__art" src="${scratchTop}" alt="" decoding="async" />
          <div class="scratch-shop-board__content">
            <div class="scratch-shop-board__rows">${rows}</div>
            ${
              shopInteractive
                ? `<div class="scratch-shop-board__footer">
                    <button
                      type="button"
                      class="scratch-shop-board__buy"
                      data-action="buy-scratch-card"
                      ${sl.phase === "purchase_pending" || !canBuy ? " disabled" : ""}
                    >
                      ${escapeHtml(buyLabel)}
                    </button>
                    ${warningMessage ? `<p class="scratch-shop-board__warn">${escapeHtml(warningMessage)}</p>` : ""}
                  </div>`
                : ""
            }
          </div>
        </section>
      `;

  return `
    <div class="view scratch-lottery-view scratch-lottery-view--scratch-shop ticket-view">
      ${sl.activeCard ? "" : `<div class="ticket-view__phaser" data-phaser-host="ticket" aria-hidden="true"></div>`}
      ${shopPanel}
      ${scratchPanel}
    </div>
  `;
}

function renderLiveEngineCard(live: LiveDataState, locale: AppLocale): string {
  const sessionMeta =
    live.sessionKind === "guest"
      ? tr(locale, "liveGuestMeta")
      : live.appToken
        ? tr(locale, "liveSignedInMeta")
        : tr(locale, "liveSignedOutMeta");
  return `
    <article class="live-engine-card">
      <div class="live-engine-card__eyebrow">${tr(locale, "liveEyebrow")}</div>
      <div class="live-engine-card__title">${tr(locale, "liveTitle")}</div>
      <p>${escapeHtml(live.authMessage)}</p>
      <p>${escapeHtml(live.dashboardMessage)}</p>
      <p class="live-engine-card__meta">
        ${sessionMeta}
      </p>
    </article>
  `;
}

function renderScratchSlot(slot: ScratchSlot, stage: PlayStage, locale: AppLocale): string {
  const isFinalActive = stage === "ticket-final" && slot.id === 2 && !slot.revealed;
  const isLocked = slot.id === 2 && (stage === "ticket" || stage === "decision");
  const isActive = isFinalActive;
  const classNames = [
    "ticket-slot",
    slot.revealed ? "ticket-slot--revealed" : "ticket-slot--hidden",
    isActive ? "ticket-slot--active" : "",
    isLocked ? "ticket-slot--locked" : "",
    slot.revealed && slot.kind === "cash" ? "ticket-slot--cash" : "",
    slot.revealed && slot.kind === "multiplier" ? "ticket-slot--multiplier" : "",
    slot.revealed && slot.kind === "bust" ? "ticket-slot--bust" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const slotLabel =
    slot.revealed || slot.id !== 2 || isFinalActive
      ? slot.label
      : isLocked
        ? tr(locale, "ticketSlotLock")
        : tr(locale, "ticketSlotQ");
  const scratchAria = interpolate(tr(locale, "scratchAriaSlot"), { n: slot.id + 1 });
  const scratchOverlay =
    isActive && !slot.revealed
      ? `<canvas class="ticket-slot__scratch" data-scratch-slot-id="${slot.id}" aria-label="${escapeHtml(scratchAria)}"></canvas>`
      : "";

  return `
    <article class="${classNames}" data-slot-cell-id="${slot.id}">
      <span class="ticket-slot__spark"></span>
      <span class="ticket-slot__mark">${slotLabel}</span>
      ${scratchOverlay}
    </article>
  `;
}

function renderScratchBoard(play: PlayState, locale: AppLocale): string {
  if (play.stage !== "ticket") {
    return "";
  }

  return `<canvas class="ticket-grid__scratch-board" data-scratch-board="opening" aria-label="${escapeHtml(
    tr(locale, "scratchAriaStrip"),
  )}"></canvas>`;
}

function renderScratchFooter(play: PlayState, locale: AppLocale): string {
  if (play.stage === "ticket") {
    return tr(locale, "scratchFooterTicket");
  }

  if (play.stage === "ticket-final") {
    return tr(locale, "scratchFooterFinal");
  }

  return tr(locale, "scratchFooterDecision");
}

function renderTicketSceneBadge(play: PlayState, locale: AppLocale): string {
  switch (play.stage) {
    case "decision":
      return tr(locale, "ticketBadgeDecision");
    case "ticket-final":
      return tr(locale, "ticketBadgeFinal");
    default:
      return tr(locale, "ticketBadgeDefault");
  }
}

function renderTicketOddsPanel(play: PlayState, locale: AppLocale): string {
  return `
    <div class="ticket-odds__title">${tr(locale, "ticketOddsTitle")}</div>
    <p class="ticket-odds__subtitle">${tr(locale, "ticketOddsSubtitle")}</p>
    <div class="ticket-odds__list">
      ${renderTicketOdds(locale)}
    </div>
    <div class="ticket-odds__note">${renderTicketOddsNote(play, locale)}</div>
  `;
}

function renderTicketOdds(locale: AppLocale): string {
  const rows = [
    {
      kind: "safe",
      labelKey: "ticketOddFirst" as const,
      chanceKey: "ticketOddChance100" as const,
      payoutKey: "ticketOddPayout10" as const,
    },
    {
      kind: "safe",
      labelKey: "ticketOddSecond" as const,
      chanceKey: "ticketOddChance100" as const,
      payoutKey: "ticketOddPayout30" as const,
    },
    {
      kind: "jackpot",
      labelKey: "ticketOddFinal" as const,
      chanceKey: "ticketOddChance50" as const,
      payoutKey: "ticketOddPayout120" as const,
    },
    {
      kind: "bust",
      labelKey: "ticketOddBust" as const,
      chanceKey: "ticketOddChance50" as const,
      payoutKey: "ticketOddPayout0" as const,
    },
  ];

  return rows
    .map(
      (row) => `
        <div class="ticket-odds__item ticket-odds__item--${row.kind}">
          <span class="ticket-odds__chip"></span>
          <div class="ticket-odds__copy">
            <strong>${tr(locale, row.labelKey)}</strong>
            <small>${tr(locale, row.chanceKey)}</small>
          </div>
          <span class="ticket-odds__payout">${tr(locale, row.payoutKey)}</span>
        </div>
      `,
    )
    .join("");
}

function renderTicketOddsNote(play: PlayState, locale: AppLocale): string {
  const sealedCount = play.slots.filter((slot) => !slot.revealed).length;

  switch (play.stage) {
    case "decision":
      return tr(locale, "ticketOddNoteDecision");
    case "ticket-final":
      return tr(locale, "ticketOddNoteFinal");
    case "bust":
      return tr(locale, "ticketOddNoteBust");
    case "ticket-win":
      return tr(locale, "ticketOddNoteWin");
    default:
      return interpolate(tr(locale, "ticketOddNoteDefault"), { n: sealedCount });
  }
}
