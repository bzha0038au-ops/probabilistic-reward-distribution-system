import type { AppLocale } from "../app-types";
import { escapeHtml } from "../game-utils";
import { tr, type MessageKey } from "../i18n";

import achieveHeroArt from "../assets/achieve-hero 1.png";

export interface AchievementViewOptions {
  bestTake: number;
  runCount: number;
  storyDay: number;
  badgesOpen: boolean;
  locale: AppLocale;
}

type AchievementBadgeTone = "pink" | "violet" | "gold" | "green" | "gray";
type AchievementBadgeState = "claimed" | "progress" | "locked";

interface AchievementBadgeCard {
  id: string;
  tone: AchievementBadgeTone;
  state: AchievementBadgeState;
  iconLabel: string;
  title: MessageKey;
  description: MessageKey;
  progressLabel?: string;
  progressPercent?: number;
  claimedDate?: string;
  showLock?: boolean;
}

interface AchievementSummary {
  percent: number;
  completed: string;
  total: string;
}

const HIGH_ROLLER_TARGET = 10_000;
const LUCKY_SCRATCH_TARGET = 1;
const OFF_THE_BOOKS_TARGET = 5;
const LAST_CALL_TARGET = 30;
const LEGEND_TARGET = 100_000;

export function renderAchievementView(options: AchievementViewOptions): string {
  const badgesOpen = options.badgesOpen;
  const locale = options.locale;
  const cards = buildAchievementCards(options);
  const summary = buildAchievementSummary(cards, locale);
  const toggleLabel = badgesOpen ? tr(locale, "achievementCollapse") : tr(locale, "achievementExpand");

  return `
    <div class="view achievement-view">
      <section class="achievement-hero">
        <div class="achievement-hero__copy">
          <h1>
            <span>${escapeHtml(tr(locale, "achievementHeroTitleLine1"))}</span>
            <span>${escapeHtml(tr(locale, "achievementHeroTitleLine2"))}</span>
          </h1>
          <p>${escapeHtml(tr(locale, "achievementHeroBody"))}</p>
        </div>
        <div class="achievement-hero__stats">
          <div class="achievement-hero__percent">${summary.percent}%</div>
          <div class="achievement-hero__ratio">${summary.completed} / ${summary.total}</div>
        </div>
        <div class="achievement-hero__art" aria-hidden="true">
          <img src="${achieveHeroArt}" alt="" decoding="async" />
        </div>
        <div
          class="achievement-hero__bar"
          role="progressbar"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow="${summary.percent}"
        >
          <span style="width:${summary.percent}%"></span>
        </div>
      </section>

      <section class="achievement-badges">
        <div class="achievement-badges__head">
          <h2 class="achievement-badges__title">
            ${escapeHtml(tr(locale, "badgesTitle"))}
            <span aria-hidden="true">✦</span>
          </h2>
          <button
            type="button"
            class="achievement-badges__drawer-btn"
            data-action="achievement-badges-toggle"
            data-label-open="${escapeHtml(tr(locale, "achievementCollapse"))}"
            data-label-closed="${escapeHtml(tr(locale, "achievementExpand"))}"
            aria-expanded="${badgesOpen ? "true" : "false"}"
            aria-controls="achievement-badges-panel"
            id="achievement-badges-trigger"
          >
            <span class="achievement-badges__drawer-btn-text">${escapeHtml(toggleLabel)}</span>
            <span class="achievement-badges__chevron" aria-hidden="true">${renderAchievementChevron()}</span>
          </button>
        </div>
        <div
          class="achievement-badges__collapsible${badgesOpen ? " achievement-badges__collapsible--open" : ""}"
          id="achievement-badges-panel"
          role="region"
          aria-labelledby="achievement-badges-trigger"
          aria-hidden="${badgesOpen ? "false" : "true"}"
        >
          <div class="achievement-badges__collapsible-inner">
            <div class="achievement-badge-list">
              ${cards.map((card) => renderAchievementBadge(card, locale)).join("")}
            </div>
          </div>
        </div>
      </section>
    </div>
  `;
}

function buildAchievementCards(options: AchievementViewOptions): readonly AchievementBadgeCard[] {
  const fallbackDate = tr(options.locale, "profileFallbackDate");
  const firstPourComplete = isThresholdMet(options.runCount, 1);
  const highRollerComplete = isThresholdMet(options.bestTake, HIGH_ROLLER_TARGET);
  const lastCallComplete = isThresholdMet(options.storyDay, LAST_CALL_TARGET);

  return [
    {
      id: "first-pour",
      tone: "pink",
      state: firstPourComplete ? "claimed" : "progress",
      iconLabel: "FP",
      title: "achievementBadgeFirstPourTitle",
      description: "achievementBadgeFirstPourDesc",
      progressLabel: firstPourComplete ? undefined : formatRatio(options.runCount, 1, options.locale),
      progressPercent: firstPourComplete ? undefined : formatPercent(options.runCount, 1),
      claimedDate: firstPourComplete ? fallbackDate : undefined,
    },
    {
      id: "high-roller",
      tone: "violet",
      state: highRollerComplete ? "claimed" : "progress",
      iconLabel: "HR",
      title: "achievementBadgeHighRollerTitle",
      description: "achievementBadgeHighRollerDesc",
      progressLabel: highRollerComplete ? undefined : formatRatio(options.bestTake, HIGH_ROLLER_TARGET, options.locale),
      progressPercent: highRollerComplete ? undefined : formatPercent(options.bestTake, HIGH_ROLLER_TARGET),
      claimedDate: highRollerComplete ? fallbackDate : undefined,
    },
    {
      id: "lucky-scratch",
      tone: "gold",
      state: "progress",
      iconLabel: "LS",
      title: "achievementBadgeLuckyScratchTitle",
      description: "achievementBadgeLuckyScratchDesc",
      progressLabel: formatRatio(null, LUCKY_SCRATCH_TARGET, options.locale),
      progressPercent: 0,
    },
    {
      id: "off-the-books",
      tone: "gold",
      state: "progress",
      iconLabel: "OB",
      title: "achievementBadgeOffBooksTitle",
      description: "achievementBadgeOffBooksDesc",
      progressLabel: formatRatio(null, OFF_THE_BOOKS_TARGET, options.locale),
      progressPercent: 0,
    },
    {
      id: "last-call-survivor",
      tone: "green",
      state: lastCallComplete ? "claimed" : "progress",
      iconLabel: "LC",
      title: "achievementBadgeLastCallTitle",
      description: "achievementBadgeLastCallDesc",
      progressLabel: lastCallComplete ? undefined : formatRatio(options.storyDay, LAST_CALL_TARGET, options.locale),
      progressPercent: lastCallComplete ? undefined : formatPercent(options.storyDay, LAST_CALL_TARGET),
      claimedDate: lastCallComplete ? fallbackDate : undefined,
    },
    {
      id: "legend",
      tone: "gray",
      state: "locked",
      iconLabel: "LG",
      title: "achievementBadgeLegendTitle",
      description: "achievementBadgeLegendDesc",
      progressLabel: formatRatio(null, LEGEND_TARGET, options.locale),
      progressPercent: 0,
      showLock: true,
    },
  ] as const;
}

function buildAchievementSummary(cards: readonly AchievementBadgeCard[], locale: AppLocale): AchievementSummary {
  const completed = cards.filter((card) => card.state === "claimed").length;
  const total = cards.length;

  return {
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
    completed: formatAchievementNumber(completed, locale),
    total: formatAchievementNumber(total, locale),
  };
}

function renderAchievementBadge(card: AchievementBadgeCard, locale: AppLocale): string {
  const cardClasses = [
    "achievement-badge",
    `achievement-badge--${card.tone}`,
    `achievement-badge--${card.state}`,
  ].join(" ");

  return `
    <article class="${cardClasses}">
      <div class="achievement-badge__iconWell" aria-hidden="true">
        <div class="achievement-badge__iconCore">
          <span class="achievement-badge__iconLabel">${escapeHtml(card.iconLabel)}</span>
        </div>
      </div>
      <div class="achievement-badge__copy">
        <h3>${escapeHtml(tr(locale, card.title))}</h3>
        <p>${escapeHtml(tr(locale, card.description))}</p>
      </div>
      <div class="achievement-badge__status">
        ${renderAchievementBadgeStatus(card, locale)}
      </div>
    </article>
  `;
}

function renderAchievementBadgeStatus(card: AchievementBadgeCard, locale: AppLocale): string {
  if (card.state === "claimed") {
    return `
      <span class="achievement-badge__stamp">${escapeHtml(tr(locale, "achievementClaimed"))}</span>
      <span class="achievement-badge__meta">${escapeHtml(card.claimedDate ?? "00/00/00")}</span>
    `;
  }

  return `
    ${card.showLock ? `<span class="achievement-badge__lock" aria-hidden="true">${renderAchievementLock()}</span>` : ""}
    <div
      class="achievement-badge__bar"
      role="progressbar"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow="${Math.round(card.progressPercent ?? 0)}"
    >
      <span style="width:${Math.max(0, Math.min(100, card.progressPercent ?? 0))}%"></span>
    </div>
    <span class="achievement-badge__meta">${escapeHtml(card.progressLabel ?? "0 / 0")}</span>
  `;
}

function renderAchievementChevron(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m7 14 5-5 5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
}

function renderAchievementLock(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8.5 10.2V8.4a3.5 3.5 0 1 1 7 0v1.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="6.2" y="10.2" width="11.6" height="9.4" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.8"/>
    </svg>
  `;
}

function isThresholdMet(value: number, target: number): boolean {
  return Number.isFinite(value) && value >= target;
}

function formatPercent(value: number | null, target: number): number {
  if (value === null || !Number.isFinite(value) || target <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round((value / target) * 100)));
}

function formatRatio(value: number | null, target: number, locale: AppLocale): string {
  const fallback = tr(locale, "profileFallbackText");
  const left = value === null || !Number.isFinite(value) || value < 0 ? fallback : formatAchievementNumber(value, locale);
  return `${left} / ${formatAchievementNumber(target, locale)}`;
}

function formatAchievementNumber(value: number, locale: AppLocale): string {
  return new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en-US", {
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.round(value)));
}
