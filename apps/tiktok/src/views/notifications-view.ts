import type { AppLocale, StoryDayJournalEntry } from "../app-types";
import { escapeHtml } from "../game-utils";
import { interpolate, tr, type MessageKey } from "../i18n";

import heroInbox from "../assets/notifications-hero1.png";
import heroJournal from "../assets/notifications-hero2.png";
import heroBoard from "../assets/notifications-hero3.png";
import hintArt from "../assets/notifications-hint.png";
import iconInbox from "../assets/notifications-icon1.png";
import iconJournal from "../assets/notifications-icon2.png";
import iconSee from "../assets/notifications-icon3.png";
import iconUpdate from "../assets/notifications-icon3-1.png";
import iconOpportunity from "../assets/notifications-icon3-2.png";
import iconRisk from "../assets/notifications-icon3-3.png";

export interface NotificationsViewOptions {
  locale: AppLocale;
  storyDayJournal: StoryDayJournalEntry[];
}

interface FeedItem {
  icon: string;
  titleKey: MessageKey;
  bodyKey: MessageKey;
}

const FEED_ITEMS: readonly FeedItem[] = [
  {
    icon: iconUpdate,
    titleKey: "notificationsSeeItem1Title",
    bodyKey: "notificationsSeeItem1Body",
  },
  {
    icon: iconOpportunity,
    titleKey: "notificationsSeeItem2Title",
    bodyKey: "notificationsSeeItem2Body",
  },
  {
    icon: iconRisk,
    titleKey: "notificationsSeeItem3Title",
    bodyKey: "notificationsSeeItem3Body",
  },
];

export function renderNotificationsView(options: NotificationsViewOptions): string {
  const { locale, storyDayJournal } = options;

  return `
    <div class="view notifications-view">
      <header class="notifications-view__header" aria-label="${escapeHtml(tr(locale, "notificationsHeaderTitle"))}">
        <span class="notifications-view__line" aria-hidden="true"></span>
        <span class="notifications-view__star" aria-hidden="true">✦</span>
        <h1>${escapeHtml(tr(locale, "notificationsHeaderTitle"))}</h1>
        <span class="notifications-view__star" aria-hidden="true">✦</span>
        <span class="notifications-view__line" aria-hidden="true"></span>
      </header>

      <section class="notifications-card notifications-card--inbox">
        <div class="notifications-card__stack">
          <div class="notifications-card__titleRow notifications-card__titleRow--inbox">
            <img class="notifications-card__sectionIcon" src="${iconInbox}" alt="" decoding="async" />
            <div class="notifications-card__titleCopy">
              <h2>${escapeHtml(tr(locale, "notificationsInboxTitle"))}</h2>
              <p>${escapeHtml(tr(locale, "notificationsInboxBody"))}</p>
            </div>
          </div>
          <div class="notifications-card__topRow notifications-card__topRow--inbox">
            <div class="notifications-card__hero notifications-card__hero--mailbox">
              <img src="${heroInbox}" alt="" decoding="async" />
            </div>
            <div class="notifications-card__main notifications-card__main--inbox">
              <ul class="notifications-bulletList" aria-label="${escapeHtml(tr(locale, "notificationsInboxListAria"))}">
                <li>${escapeHtml(tr(locale, "notificationsInboxItem1"))}</li>
                <li>${escapeHtml(tr(locale, "notificationsInboxItem2"))}</li>
                <li>${escapeHtml(tr(locale, "notificationsInboxItem3"))}</li>
                <li>${escapeHtml(tr(locale, "notificationsInboxItem4"))}</li>
              </ul>
            </div>
          </div>
          <div class="notifications-callout">
            <p>${escapeHtml(tr(locale, "notificationsInboxHintLine1"))}</p>
            <p>${escapeHtml(tr(locale, "notificationsInboxHintLine2"))}</p>
          </div>
        </div>
      </section>

      <section class="notifications-card notifications-card--journal">
        <div class="notifications-card__main notifications-card__main--journal">
          <div class="notifications-card__titleRow">
            <img class="notifications-card__sectionIcon" src="${iconJournal}" alt="" decoding="async" />
            <div class="notifications-card__titleCopy">
              <h2>${escapeHtml(tr(locale, "notificationsJournalTitle"))}</h2>
              <p>${escapeHtml(tr(locale, "notificationsJournalBody"))}</p>
            </div>
          </div>
          ${renderJournalBox(locale, storyDayJournal)}
        </div>
        <div class="notifications-card__hero notifications-card__hero--journal">
          <img src="${heroJournal}" alt="" decoding="async" />
        </div>
      </section>

      <section class="notifications-card notifications-card--feed">
        <div class="notifications-card__main notifications-card__main--feed">
          <div class="notifications-card__titleRow">
            <img class="notifications-card__sectionIcon" src="${iconSee}" alt="" decoding="async" />
            <div class="notifications-card__titleCopy">
              <h2>${escapeHtml(tr(locale, "notificationsSeeTitle"))}</h2>
              <p>${escapeHtml(tr(locale, "notificationsSeeBody"))}</p>
            </div>
          </div>
          <div class="notifications-feedLayout">
            <img class="notifications-feedLayout__board" src="${heroBoard}" alt="" decoding="async" />
            <div class="notifications-feedList" aria-label="${escapeHtml(tr(locale, "notificationsSeeListAria"))}">
              ${FEED_ITEMS.map((item) => renderFeedItem(locale, item)).join("")}
            </div>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderJournalBox(locale: AppLocale, storyDayJournal: readonly StoryDayJournalEntry[]): string {
  if (!storyDayJournal.length) {
    return `
      <div class="notifications-journalBox notifications-journalBox--empty">
        <img class="notifications-journalBox__hintArt" src="${hintArt}" alt="" decoding="async" />
        <div class="notifications-journalBox__copy">
          <p class="notifications-journalBox__title">${escapeHtml(tr(locale, "notificationsJournalEmptyTitle"))}</p>
          <p>${escapeHtml(tr(locale, "notificationsJournalEmptyBody"))}</p>
        </div>
      </div>
    `;
  }

  return `
    <div class="notifications-journalBox notifications-journalBox--filled">
      <div class="notifications-journalLog" aria-label="${escapeHtml(tr(locale, "notificationsJournalLogAria"))}">
        ${storyDayJournal
          .slice(0, 2)
          .map((entry) => {
            const ribbon = interpolate(tr(locale, "journalDayRibbon"), { d: String(entry.endedDay) });
            const body = interpolate(tr(locale, "journalSleepBeat"), { d: String(entry.endedDay) });
            return `
              <article class="notifications-journalLog__entry">
                <span class="notifications-journalLog__ribbon">${escapeHtml(ribbon)}</span>
                <p>${escapeHtml(body)}</p>
              </article>
            `;
          })
          .join("")}
      </div>
    </div>
  `;
}

function renderFeedItem(locale: AppLocale, item: FeedItem): string {
  return `
    <article class="notifications-feedItem">
      <img class="notifications-feedItem__icon" src="${item.icon}" alt="" decoding="async" />
      <h3>${escapeHtml(tr(locale, item.titleKey))}</h3>
    </article>
  `;
}
