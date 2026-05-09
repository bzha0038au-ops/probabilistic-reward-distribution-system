import type { AppLocale, LiveDataState, StoryDayJournalEntry } from "../app-types";
import { escapeHtml, formatMoney } from "../game-utils";
import {
  interpolate,
  tr,
  trProfileAuthStatus,
  trStoredLastEndingShort,
} from "../i18n";

import hero1 from "../assets/homecard-hero1.png";
import hero2 from "../assets/homecard-hero2.png";
import hero3 from "../assets/homecard-hero3.png";
import hero4 from "../assets/homecard-hero4.png";
import hero5 from "../assets/homecard-hero5.png";
import hero6 from "../assets/homecard-hero6.png";
import profileCardArt from "../assets/porlie-card 1.png";

interface ProfileViewOptions {
  live: LiveDataState;
  runCount: number;
  bestTake: number;
  cash: number;
  lastEnding: string;
  locale: AppLocale;
  storyDay: number;
  storyDayJournal: StoryDayJournalEntry[];
}

interface ProfileStatCardOptions {
  title: string;
  value: string;
  detail: string;
  accent: "violet" | "green" | "pink" | "gold";
  iconSide: "left" | "right";
  iconSrc: string;
  iconAlt: string;
}

interface ProfileDossierData {
  displayName: string;
  rankTitle: string;
  licenseId: string;
  issuedDate: string;
  expiresDate: string;
  nightCount: string;
  cashOnHand: string;
  runCount: string;
  dayLogCount: string;
  bestTake: string;
  sessionStatus: string;
  lastEndingShort: string;
  currentDayLabel: string;
  lastRunMeta: string;
}

export function renderProfileView(options: ProfileViewOptions): string {
  const locale = options.locale;
  const dossier = buildProfileDossierData(options);

  return `
    <div class="view profile-view">
      <section class="profile-license">
        <div class="profile-license__sheet">
          <img
            class="profile-license__art"
            src="${profileCardArt}"
            alt=""
            decoding="async"
          />
          <div class="profile-license__value profile-license__value--name">${escapeHtml(dossier.displayName)}</div>
          <div class="profile-license__value profile-license__value--title">${escapeHtml(dossier.rankTitle)}</div>
          <div class="profile-license__value profile-license__value--license">${escapeHtml(dossier.licenseId)}</div>
          <div class="profile-license__value profile-license__value--issued">${escapeHtml(dossier.issuedDate)}</div>
          <div class="profile-license__value profile-license__value--expires">${escapeHtml(dossier.expiresDate)}</div>
        </div>
      </section>

      <section class="profile-dossier-grid" aria-label="${escapeHtml(tr(locale, "profileStatsTitle"))}">
        ${renderProfileStatCard({
          title: tr(locale, "profileDossierNightsSurvived"),
          value: dossier.nightCount,
          detail: `${tr(locale, "profileDossierBestTake")}\n${dossier.bestTake}`,
          accent: "violet",
          iconSide: "left",
          iconSrc: hero1,
          iconAlt: "",
        })}
        ${renderProfileStatCard({
          title: tr(locale, "profileDossierCashOnHand"),
          value: dossier.cashOnHand,
          detail: `${tr(locale, "profileDossierSession")}\n${dossier.sessionStatus}`,
          accent: "green",
          iconSide: "right",
          iconSrc: hero2,
          iconAlt: "",
        })}
        ${renderProfileStatCard({
          title: tr(locale, "profileDossierTicketsScratched"),
          value: dossier.runCount,
          detail: `${tr(locale, "profileDossierLatestEnding")}\n${dossier.lastEndingShort}`,
          accent: "pink",
          iconSide: "left",
          iconSrc: hero3,
          iconAlt: "",
        })}
        ${renderProfileStatCard({
          title: tr(locale, "profileDossierDaysLogged"),
          value: dossier.dayLogCount,
          detail: `${tr(locale, "profileDossierCurrentDay")}\n${dossier.currentDayLabel}`,
          accent: "gold",
          iconSide: "right",
          iconSrc: hero4,
          iconAlt: "",
        })}
      </section>

      <section class="profile-last-run-card" aria-label="${escapeHtml(tr(locale, "profileLastRun"))}">
        <img class="profile-last-run-card__glass" src="${hero5}" alt="" decoding="async" />
        <div class="profile-last-run-card__copy">
          <div class="profile-last-run-card__eyebrow">✦ ${escapeHtml(tr(locale, "profileLastRun"))} ✦</div>
          <div class="profile-last-run-card__title">${escapeHtml(dossier.lastEndingShort)}</div>
          <div class="profile-last-run-card__label">${escapeHtml(tr(locale, "profileDossierLastRunLabel"))}</div>
          <div class="profile-last-run-card__amount">${escapeHtml(dossier.bestTake)}</div>
          <div class="profile-last-run-card__meta">${escapeHtml(dossier.lastRunMeta)}</div>
        </div>
        <img class="profile-last-run-card__note" src="${hero6}" alt="" decoding="async" />
      </section>
    </div>
  `;
}

function buildProfileDossierData(options: ProfileViewOptions): ProfileDossierData {
  const fallbackText = tr(options.locale, "profileFallbackText");

  return {
    displayName: formatDisplayName(options.live, fallbackText),
    rankTitle: formatRankTitle(options, fallbackText),
    licenseId: formatLicenseId(options.live, options.locale),
    issuedDate: tr(options.locale, "profileFallbackDate"),
    expiresDate: formatProfileDate(options.live.sessionExpiresAt, options.locale),
    nightCount: formatCount(options.storyDay, fallbackText),
    cashOnHand: formatAmount(options.cash, fallbackText),
    runCount: formatCount(options.runCount, fallbackText),
    dayLogCount: formatCount(options.storyDayJournal.length, fallbackText),
    bestTake: formatAmount(options.bestTake, fallbackText),
    sessionStatus: trProfileAuthStatus(
      options.locale,
      options.live.authStatus,
      options.live.sessionKind,
    ),
    lastEndingShort: trStoredLastEndingShort(options.locale, options.lastEnding),
    currentDayLabel: interpolate(tr(options.locale, "journalDayRibbon"), {
      d: formatCount(options.storyDay, fallbackText),
    }),
    lastRunMeta: interpolate(tr(options.locale, "profileDossierMetaDayRun"), {
      day: formatCount(options.storyDay, fallbackText),
      run: formatCount(options.runCount, fallbackText),
    }),
  };
}

function formatDisplayName(live: LiveDataState, fallback: string): string {
  const displayName = live.displayName?.trim();
  return displayName ? displayName : fallback;
}

function formatRankTitle(options: ProfileViewOptions, fallback: string): string {
  if (!Number.isFinite(options.runCount) || !Number.isFinite(options.bestTake)) {
    return fallback;
  }
  if (options.bestTake >= 100) {
    return tr(options.locale, "profileRankHighRoller");
  }
  if (options.runCount >= 5) {
    return tr(options.locale, "profileRankCardShark");
  }
  if (options.runCount >= 1) {
    return tr(options.locale, "profileRankNewBlood");
  }
  return fallback;
}

function formatLicenseId(live: LiveDataState, locale: AppLocale): string {
  const source = `${live.tiktokOpenId ?? ""}${live.appUserId ?? ""}`.replace(/[^a-z0-9]/gi, "").toUpperCase();
  if (!source) {
    return tr(locale, "profileFallbackLicense");
  }
  const normalized = `${source}000000`.slice(0, 6);
  return `SC-${normalized.slice(0, 3)}-${normalized.slice(3, 6)}`;
}

function formatProfileDate(raw: string | null, locale: AppLocale): string {
  if (!raw) {
    return tr(locale, "profileFallbackDate");
  }
  const date = new Date(raw);
  if (Number.isNaN(date.valueOf())) {
    return tr(locale, "profileFallbackDate");
  }
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = String(date.getFullYear());
  return `${day} / ${month} / ${year}`;
}

function formatCount(value: number, fallback: string): string {
  if (!Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return String(Math.floor(value));
}

function formatAmount(value: number, fallback: string): string {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return formatMoney(Math.max(0, Math.round(value)));
}

function renderProfileStatCard(options: ProfileStatCardOptions): string {
  const detailLines = options.detail.split("\n");

  return `
    <article class="profile-dossier-card profile-dossier-card--${options.accent} profile-dossier-card--icon-${options.iconSide}">
      <img
        class="profile-dossier-card__icon profile-dossier-card__icon--${options.iconSide}"
        src="${options.iconSrc}"
        alt="${escapeHtml(options.iconAlt)}"
        decoding="async"
      />
      <div class="profile-dossier-card__body">
        <div class="profile-dossier-card__title">${escapeHtml(options.title)}</div>
        <div class="profile-dossier-card__value">${escapeHtml(options.value)}</div>
        <div class="profile-dossier-card__detail">
          ${detailLines
            .map((line, index) => {
              const detailClass =
                detailLines.length === 1
                  ? "profile-dossier-card__detail-line profile-dossier-card__detail-line--single"
                  : index === 0
                    ? "profile-dossier-card__detail-line profile-dossier-card__detail-line--label"
                    : "profile-dossier-card__detail-line profile-dossier-card__detail-line--value";
              return `<span class="${detailClass}">${escapeHtml(line)}</span>`;
            })
            .join("")}
        </div>
      </div>
    </article>
  `;
}
