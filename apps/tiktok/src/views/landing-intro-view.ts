import type { AppLocale, AppState } from "../app-types";
import { escapeHtml } from "../game-utils";
import { tr, type MessageKey } from "../i18n/catalog";
import { renderLandingFooterNav } from "./landing-footer-nav";

import homeMenu1Cn from "../assets/home-menu1-cn.png";
import homeMenu1 from "../assets/home-menu1.png";
import homeMenu2Cn from "../assets/home-menu2-cn.png";
import homeMenu2 from "../assets/home-menu2.png";
import homeMenu3Cn from "../assets/home-menu3-cn.png";
import homeMenu3 from "../assets/home-menu3.png";
import homeMenu4Cn from "../assets/home-menu4-cn.png";
import homeMenu4 from "../assets/home-menu4.png";
import homeMenu5Cn from "../assets/home-menu5-cn.png";
import homeMenu5 from "../assets/home-menu5.png";

interface LandingIntroViewOptions {
  state: AppState;
  locale: AppLocale;
}

const HOME_MENU_IMAGES: Record<AppLocale, readonly string[]> = {
  en: [homeMenu1, homeMenu2, homeMenu3, homeMenu4, homeMenu5],
  zh: [homeMenu1Cn, homeMenu2Cn, homeMenu3Cn, homeMenu4Cn, homeMenu5Cn],
};

const HOME_MENU_ITEMS: readonly { action: string; ariaKey: MessageKey }[] = [
  { action: "start-run", ariaKey: "ctaScratch" },
  { action: "start-gatcha", ariaKey: "ctaPachinko" },
  { action: "start-blackjack", ariaKey: "ctaBlackjack" },
  { action: "start-spill-job", ariaKey: "ctaSpillJob" },
  { action: "start-off-books", ariaKey: "ctaOffBooks" },
];

export function renderLandingIntroView(options: LandingIntroViewOptions): string {
  const { locale } = options;
  const menuImages = HOME_MENU_IMAGES[locale];

  const menuButtons = HOME_MENU_ITEMS.map((item, index) => {
    const src = menuImages[index];
    const label = escapeHtml(tr(locale, item.ariaKey));
    return `
      <button
        type="button"
        class="landing-home-menu__btn"
        data-action="${item.action}"
        aria-label="${label}"
      >
        <img class="landing-home-menu__img" src="${src}" alt="" decoding="async" />
      </button>
    `;
  }).join("");

  return `
    <div class="landing-home">
      <div class="landing-home__backdrop"></div>
      <div class="landing-home__grain"></div>
      <div class="landing-home__phaser" data-phaser-host="intro" aria-hidden="true"></div>

      <div class="landing-home-menu">
        ${menuButtons}
      </div>

      ${renderLandingFooterNav({
        activeTab: options.state.activeTab,
        playStage: options.state.play.stage,
        absolute: true,
        locale,
      })}
    </div>
  `;
}
