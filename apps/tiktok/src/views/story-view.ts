import type { AppLocale, AppTab } from "../app-types";
import { escapeHtml } from "../game-utils";
import { tr, type MessageKey } from "../i18n";
import { iconMartini } from "./icons";

import worldShellCity from "../assets/story-hero1-1.png";
import worldMartini from "../assets/story-hero1-2.png";
import worldRulePoster from "../assets/story-hero2-1.png";
import worldRuleHand from "../assets/story-hero2-2.png";
import worldDreamSafe from "../assets/story-hero3-1.png";
import worldDreamCase from "../assets/story-hero3-2.png";
import castShelly from "../assets/story-hero4-1.png";
import castVix from "../assets/story-hero5-1.png";
import castBruno from "../assets/story-hero6-1.png";

const WORLD_CARDS: readonly {
  title: MessageKey;
  body: MessageKey;
  leadSrc: string;
  accentSrc: string;
  leadTab?: AppTab;
}[] = [
  {
    title: "storyWorldShellCityTitle",
    body: "storyWorldShellCityBody",
    leadSrc: worldShellCity,
    accentSrc: worldMartini,
  },
  {
    title: "storyWorldRuleTitle",
    body: "storyWorldRuleBody",
    leadSrc: worldRulePoster,
    accentSrc: worldRuleHand,
    leadTab: "privacy-policy",
  },
  {
    title: "storyWorldDreamTitle",
    body: "storyWorldDreamBody",
    leadSrc: worldDreamSafe,
    accentSrc: worldDreamCase,
  },
] as const;

const CAST_CARDS: readonly {
  name: MessageKey;
  body: MessageKey;
  portraitSrc: string;
  badgeCode: string;
  badgeKind: "skull" | "martini" | "paw";
}[] = [
  {
    name: "storyCastShellyName",
    body: "storyCastShellyBody",
    portraitSrc: castShelly,
    badgeCode: "SC",
    badgeKind: "skull",
  },
  {
    name: "storyCastVixName",
    body: "storyCastVixBody",
    portraitSrc: castVix,
    badgeCode: "VX",
    badgeKind: "martini",
  },
  {
    name: "storyCastBrunoName",
    body: "storyCastBrunoBody",
    portraitSrc: castBruno,
    badgeCode: "BR",
    badgeKind: "paw",
  },
] as const;

export function renderStoryView(locale: AppLocale): string {
  return `
    <div class="view story-page">
      <section class="story-section">
        ${renderStorySectionHeader(tr(locale, "storyWorldHeading"))}
        <div class="story-world-list">
          ${WORLD_CARDS.map((card) => renderStoryWorldCard(locale, card)).join("")}
        </div>
      </section>

      <section class="story-section story-section--cast">
        ${renderStorySectionHeader(tr(locale, "storyCastHeading"))}
        <div class="story-cast-list">
          ${CAST_CARDS.map(
            (card) => `
              <article class="story-cast-card">
                <img class="story-cast-card__portrait" src="${card.portraitSrc}" alt="" decoding="async" />
                <div class="story-cast-card__copy">
                  <h3>${escapeHtml(tr(locale, card.name))}</h3>
                  <p>${escapeHtml(tr(locale, card.body))}</p>
                </div>
                <div class="story-cast-badge" aria-hidden="true">
                  <span class="story-cast-badge__icon">${renderStoryBadgeIcon(card.badgeKind)}</span>
                  <span class="story-cast-badge__code">${escapeHtml(card.badgeCode)}</span>
                </div>
              </article>
            `,
          ).join("")}
        </div>
      </section>
    </div>
  `;
}

function renderStoryWorldCard(
  locale: AppLocale,
  card: (typeof WORLD_CARDS)[number],
): string {
  const interactiveClass = card.leadTab ? " story-world-card--link" : "";

  return `
    <article class="story-world-card${interactiveClass}">
      ${renderStoryWorldLead(card)}
      <div class="story-world-card__copy">
        <h3>${escapeHtml(tr(locale, card.title))}</h3>
        <p>${escapeHtml(tr(locale, card.body))}</p>
      </div>
      <div class="story-world-card__accent">
        <img src="${card.accentSrc}" alt="" decoding="async" />
      </div>
      ${card.leadTab ? renderStoryWorldHitbox(locale, card.leadTab) : ""}
    </article>
  `;
}

function renderStoryWorldLead(
  card: (typeof WORLD_CARDS)[number],
): string {
  const leadImage = `<img src="${card.leadSrc}" alt="" decoding="async" />`;

  return `
    <div class="story-world-card__lead">
      ${leadImage}
    </div>
  `;
}

function renderStoryWorldHitbox(locale: AppLocale, tab: AppTab): string {
  return `
    <button
      type="button"
      class="story-world-card__hitbox"
      data-action="switch-tab"
      data-tab="${tab}"
      data-legal-document-tab="privacy-policy"
      aria-label="${escapeHtml(tr(locale, "privacyPolicyOpenFromStoryAria"))}"
    ></button>
  `;
}

function renderStorySectionHeader(title: string): string {
  return `
    <header class="story-section__header">
      <span class="story-section__line" aria-hidden="true"></span>
      <span class="story-section__star" aria-hidden="true">✦</span>
      <h2>${escapeHtml(title)}</h2>
      <span class="story-section__star" aria-hidden="true">✦</span>
      <span class="story-section__line" aria-hidden="true"></span>
    </header>
  `;
}

function renderStoryBadgeIcon(kind: "skull" | "martini" | "paw"): string {
  if (kind === "martini") {
    return iconMartini();
  }
  if (kind === "paw") {
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8.3 14.1c1.4-1 2.8-1.4 3.7-1.4 1 0 2.4.4 3.8 1.4 1 .7 1.6 1.8 1.6 3 0 2.1-1.7 3.5-5.4 3.5S6.6 19.2 6.6 17c0-1.2.6-2.3 1.7-2.9Z" fill="currentColor"/>
        <ellipse cx="7.3" cy="9" rx="1.8" ry="2.2" fill="currentColor"/>
        <ellipse cx="11" cy="7.1" rx="1.8" ry="2.3" fill="currentColor"/>
        <ellipse cx="15" cy="7.1" rx="1.8" ry="2.3" fill="currentColor"/>
        <ellipse cx="18.5" cy="9.1" rx="1.7" ry="2.1" fill="currentColor"/>
      </svg>
    `;
  }
  return `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="10.3" r="6.1" fill="none" stroke="currentColor" stroke-width="1.6"/>
        <circle cx="9.7" cy="9.6" r="1.2" fill="currentColor"/>
        <circle cx="14.3" cy="9.6" r="1.2" fill="currentColor"/>
        <path d="M10.9 12.4 12 11.5l1.1.9v1.7h-2.2v-1.7Z" fill="currentColor"/>
        <path d="M10 16.2v2.6M12 16.2v2.8M14 16.2v2.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
      </svg>
    `;
}
