import type { AppLocale, AppTab, PlayStage } from "../app-types";
import { escapeHtml, formatMoney } from "../game-utils";
import { interpolate, languageToggleAria, tr } from "../i18n";
import { renderDaySleepHud } from "./day-sleep-hud";
import { iconLanguage, iconVolumeOff, iconVolumeOn } from "./icons";
import { renderLandingFooterNav } from "./landing-footer-nav";

interface AppShellOptions {
  activeTab: AppTab;
  playStage: PlayStage;
  displayCash: number;
  displayCashLabel?: string;
  screenMarkup: string;
  screenClassName?: string;
  screenStyle?: string;
  toastMessage?: string | null;
  secondaryToastMessage?: string | null;
  locale: AppLocale;
  immersive?: boolean;
  /** Win-style shell glow while blackjack hand is in the result phase. */
  blackjackResultGlow?: boolean;
  uiSoundMuted: boolean;
  storyDay: number;
  daySleepHudOpen: boolean;
  daySleepEnabled: boolean;
  suppressDayHud?: boolean;
  extraTopRight?: string;
}

function getLocaleToggleLabel(locale: AppLocale): string {
  return locale === "zh" ? "中文" : "EN";
}

export function renderShellBalanceReadout(amountLabel: string): string {
  const match = amountLabel.match(/^([^\d-]+)?(.*)$/);
  const currency = match?.[1]?.trim() ?? "";
  const digits = match?.[2] ?? amountLabel;

  return `
    ${currency ? `<span class="app-shell__balance-currency">${escapeHtml(currency)}</span>` : ""}
    <span class="app-shell__balance-digits">${escapeHtml(digits)}</span>
  `;
}

function renderLanguageToggle(locale: AppLocale): string {
  return `
    <button
      type="button"
      class="app-shell__lang-toggle"
      data-action="toggle-locale"
      aria-label="${escapeHtml(languageToggleAria(locale))}"
    >
      <span class="app-shell__lang-toggleIcon" aria-hidden="true">${iconLanguage()}</span>
      <span class="app-shell__lang-toggleLabel">${escapeHtml(getLocaleToggleLabel(locale))}</span>
    </button>
  `;
}

function renderSoundToggle(muted: boolean, locale: AppLocale): string {
  const label = muted ? tr(locale, "soundUnmute") : tr(locale, "soundMute");
  const glyph = muted ? iconVolumeOff() : iconVolumeOn();
  return `
    <button
      type="button"
      class="app-shell__sound-toggle"
      data-action="toggle-ui-sound"
      aria-pressed="${muted ? "true" : "false"}"
      aria-label="${escapeHtml(label)}"
    >
      <span class="app-shell__sound-toggleIcon" aria-hidden="true">${glyph}</span>
    </button>
  `;
}

function renderShellBalance(locale: AppLocale, displayCash: number): string {
  const amountLabel = formatMoney(Math.max(0, Math.round(displayCash)));
  const aria = interpolate(tr(locale, "appShellBalanceAria"), { amount: amountLabel });
  return `
    <div class="app-shell__balance" role="status" aria-label="${escapeHtml(aria)}">
      <span class="app-shell__balance-value" data-shell-balance>${renderShellBalanceReadout(amountLabel)}</span>
    </div>
  `;
}

export function renderAppShell(options: AppShellOptions): string {
  const resultGlowClass = options.blackjackResultGlow ? " stage-blackjack-result" : "";
  const shellSlotClass = options.extraTopRight ? " app-shell--has-extra-top-right" : "";
  const tabClass = ` app-shell--tab-${options.activeTab}`;
  const stageClasses = `stage-${options.playStage}${resultGlowClass}${shellSlotClass}${tabClass}`;

  const dayHud = options.suppressDayHud
    ? ""
      : renderDaySleepHud({
        storyDay: options.storyDay,
        open: options.daySleepHudOpen,
        locale: options.locale,
        sleepEnabled: options.daySleepEnabled,
      });
  const toastMarkup = options.toastMessage
    ? `<div class="app-shell__toast" role="status" aria-live="polite">${escapeHtml(options.toastMessage)}</div>`
    : "";
  const secondaryToastMarkup = options.secondaryToastMessage
    ? `<div class="app-shell__toast app-shell__toast--secondary${
        options.toastMessage ? " app-shell__toast--stacked" : ""
      } slot-toast--error" role="status" aria-live="polite">${escapeHtml(options.secondaryToastMessage)}</div>`
    : "";

  if (options.immersive) {
    return `
      <div class="app-shell app-shell--immersive ${stageClasses}">
        ${renderLanguageToggle(options.locale)}
        ${renderShellBalance(options.locale, options.displayCash)}
        ${options.extraTopRight ? `<div class="app-shell__extra-top-right">${options.extraTopRight}</div>` : ""}
        ${renderSoundToggle(options.uiSoundMuted, options.locale)}
        ${dayHud}
        ${toastMarkup}
        <div data-shell-secondary-toast-mount>${secondaryToastMarkup}</div>
        ${options.screenMarkup}
      </div>
    `;
  }

  return `
    <div class="app-shell ${stageClasses}">
      ${renderLanguageToggle(options.locale)}
      ${renderShellBalance(options.locale, options.displayCash)}
      ${options.extraTopRight ? `<div class="app-shell__extra-top-right">${options.extraTopRight}</div>` : ""}
      ${renderSoundToggle(options.uiSoundMuted, options.locale)}
      ${dayHud}
      ${toastMarkup}
      <div data-shell-secondary-toast-mount>${secondaryToastMarkup}</div>
      <section
        class="screen${options.screenClassName ? ` ${escapeHtml(options.screenClassName)}` : ""}"
        ${options.screenStyle ? `style="${escapeHtml(options.screenStyle)}"` : ""}
      >
        ${options.screenMarkup}
      </section>
      ${renderLandingFooterNav({
        activeTab: options.activeTab,
        playStage: options.playStage,
        absolute: true,
        locale: options.locale,
      })}
    </div>
  `;
}
