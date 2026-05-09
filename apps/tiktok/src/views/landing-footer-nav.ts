import type { AppLocale, AppTab, PlayStage } from "../app-types";
import { tr } from "../i18n";
import { iconMartini, iconOpenBook, iconProfile, iconWallet } from "./icons";

interface LandingFooterNavOptions {
  activeTab: AppTab;
  playStage: PlayStage;
  absolute?: boolean;
  locale: AppLocale;
}

export function renderLandingFooterNav(options: LandingFooterNavOptions): string {
  const navClasses = [
    "landing-footer-nav",
    options.absolute ? "landing-footer-nav--absolute" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const locale = options.locale;

  return `
    <nav class="${navClasses}">
      ${getNavItems(locale)
        .map((item) =>
          renderLandingNavItem(
            item,
            isLandingNavItemActive(item, options),
          ),
        )
        .join("")}
    </nav>
  `;
}

function isLandingNavItemActive(
  item: (ReturnType<typeof getNavItems>)[number],
  options: LandingFooterNavOptions,
): boolean {
  if (item.kind === "intro") {
    return options.activeTab === "play";
  }
  if (item.tab === "story") {
    return options.activeTab === "story" || options.activeTab === "privacy-policy";
  }
  if (item.tab === "market") {
    return options.activeTab === "market";
  }
  if (item.tab === "profile") {
    return options.activeTab === "profile" || options.activeTab === "notifications";
  }
  return false;
}

function getNavItems(locale: AppLocale) {
  return [
    { kind: "intro", label: tr(locale, "navHome"), icon: iconMartini() },
    { kind: "tab", tab: "story", label: tr(locale, "navStory"), icon: iconOpenBook() },
    { kind: "tab", tab: "market", label: tr(locale, "navMarket"), icon: iconWallet() },
    { kind: "tab", tab: "profile", label: tr(locale, "navProfile"), icon: iconProfile() },
  ] as const;
}

function renderLandingNavItem(
  item: (ReturnType<typeof getNavItems>)[number],
  active = false,
): string {
  const actionMarkup =
    item.kind === "intro"
      ? 'data-action="go-intro"'
      : `data-action="switch-tab" data-tab="${item.tab}"`;

  return `
    <button
      class="landing-footer-nav__item${active ? " landing-footer-nav__item--active" : ""}"
      ${actionMarkup}
    >
      <span class="landing-footer-nav__glyph">${item.icon}</span>
      <span class="landing-footer-nav__label">${item.label}</span>
    </button>
  `;
}
