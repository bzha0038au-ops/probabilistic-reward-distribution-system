import type { AppLocale, AppState } from "../app-types";
import { escapeHtml, formatMoney } from "../game-utils";
import { tr, type MessageKey } from "../i18n";

import marketHero from "../assets/market-hero.png";
import marketList1 from "../assets/market-list1.png";
import marketList2 from "../assets/market-list2.png";
import marketList3 from "../assets/market-list3.png";
import marketList4 from "../assets/market-list4.png";
import marketList5 from "../assets/market-list5.png";

interface MarketViewOptions {
  state: AppState;
  locale: AppLocale;
}

interface MarketSlot {
  id: string;
  titleKey: MessageKey;
  bodyKey: MessageKey;
  artSrc: string;
  price: number;
}

const MARKET_SLOTS: readonly MarketSlot[] = [
  {
    id: "first-aid-kit",
    titleKey: "marketShopItem1Title",
    bodyKey: "marketShopItem1Body",
    artSrc: marketList1,
    price: 750,
  },
  {
    id: "lucky-bottle",
    titleKey: "marketShopItem2Title",
    bodyKey: "marketShopItem2Body",
    artSrc: marketList2,
    price: 1200,
  },
  {
    id: "brass-knuckles",
    titleKey: "marketShopItem3Title",
    bodyKey: "marketShopItem3Body",
    artSrc: marketList3,
    price: 1500,
  },
  {
    id: "debt-forgiver",
    titleKey: "marketShopItem4Title",
    bodyKey: "marketShopItem4Body",
    artSrc: marketList4,
    price: 2000,
  },
  {
    id: "vip-pass",
    titleKey: "marketShopItem5Title",
    bodyKey: "marketShopItem5Body",
    artSrc: marketList5,
    price: 3000,
  },
] as const;

export function renderMarketView(options: MarketViewOptions): string {
  const { state, locale } = options;

  return `
    <div class="view market-page">
      <header class="market-page__header" aria-label="${escapeHtml(tr(locale, "marketShopTitle"))}">
        <span class="market-page__line" aria-hidden="true"></span>
        <span class="market-page__star" aria-hidden="true">✦</span>
        <h1>${escapeHtml(tr(locale, "marketShopTitle"))}</h1>
        <span class="market-page__star" aria-hidden="true">✦</span>
        <span class="market-page__line" aria-hidden="true"></span>
      </header>

      <section class="market-hero-card">
        <img class="market-hero-card__art" src="${marketHero}" alt="" decoding="async" />
        <div class="market-hero-card__copy">
          <h2>${escapeHtml(tr(locale, "marketShopHeroTitle"))}</h2>
          <p>${escapeHtml(tr(locale, "marketShopHeroBody"))}</p>
        </div>
      </section>

      <section class="market-item-list" aria-label="${escapeHtml(tr(locale, "marketShopItemsAria"))}">
        ${MARKET_SLOTS.map((slot) => renderMarketSlot(slot, locale, state.cash)).join("")}
      </section>
    </div>
  `;
}

function renderMarketSlot(slot: MarketSlot, locale: AppLocale, cash: number): string {
  const lockedClass = cash < slot.price ? " market-item-card--locked" : "";

  return `
    <article class="market-item-card${lockedClass}" data-market-slot="${escapeHtml(slot.id)}">
      <div class="market-item-card__assetWrap">
        <img class="market-item-card__asset" src="${slot.artSrc}" alt="" decoding="async" />
      </div>
      <div class="market-item-card__copy">
        <div class="market-item-card__topRow">
          <h3>${escapeHtml(tr(locale, slot.titleKey))}</h3>
          <div class="market-item-card__price">${escapeHtml(formatMoney(slot.price))}</div>
        </div>
        <p>${escapeHtml(tr(locale, slot.bodyKey))}</p>
      </div>
    </article>
  `;
}
