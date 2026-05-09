import type { AppLocale } from "../app-types";
import { escapeHtml } from "../game-utils";
import { interpolate, tr } from "../i18n";
import { iconBell, iconMoon, iconTrophy } from "./icons";

export interface DaySleepHudOptions {
  storyDay: number;
  open: boolean;
  locale: AppLocale;
  sleepEnabled: boolean;
}

export function renderDaySleepHud(options: DaySleepHudOptions): string {
  const { storyDay, locale, open, sleepEnabled } = options;
  const statusAria = interpolate(tr(locale, "dayHudToggleAria"), { n: String(storyDay) });
  const sleepAria = interpolate(tr(locale, "daySleepAria"), { n: String(storyDay + 1) });
  const prefix = "DAY";
  const value = String(storyDay);
  const rootClass = buildDaySleepHudRootClass(open);

  return `
    <div class="${rootClass}" data-day-sleep-root>
      <div class="day-sleep-hud__hub">
        <div class="day-sleep-hud__fan" id="day-sleep-hud-fan" aria-hidden="${open ? "false" : "true"}">
          ${renderDayHudButton({
            open,
            action: "sleep-day",
            label: tr(locale, "daySleep"),
            ariaLabel: sleepAria,
            icon: iconMoon(),
            modifier: "sleep",
            disabled: !sleepEnabled,
          })}
          ${renderDayHudButton({
            open,
            action: "switch-tab",
            tab: "achievement",
            label: tr(locale, "dayHudAchievement"),
            ariaLabel: tr(locale, "dayHudAchievementAria"),
            icon: iconTrophy(),
            modifier: "achievement",
          })}
          ${renderDayHudButton({
            open,
            action: "switch-tab",
            tab: "notifications",
            label: tr(locale, "dayHudNotifications"),
            ariaLabel: tr(locale, "dayHudNotificationsAria"),
            icon: iconBell(),
            modifier: "notifications",
          })}
        </div>
        <button
          type="button"
          class="day-sleep-hud__orb"
          data-action="toggle-day-sleep-hud"
          aria-label="${escapeHtml(statusAria)}"
          aria-controls="day-sleep-hud-fan"
          aria-expanded="${open ? "true" : "false"}"
        >
          <span class="day-sleep-hud__orb-prefix">${escapeHtml(prefix)}</span>
          <span class="day-sleep-hud__orb-value">${escapeHtml(value)}</span>
        </button>
      </div>
    </div>
  `;
}

function buildDaySleepHudRootClass(open: boolean): string {
  if (!open) {
    return "day-sleep-hud";
  }

  return "day-sleep-hud day-sleep-hud--open day-sleep-hud--achievement-visible day-sleep-hud--alerts-visible";
}

function renderDayHudButton(options: {
  open: boolean;
  action: "sleep-day" | "switch-tab";
  tab?: "achievement" | "notifications";
  label: string;
  ariaLabel: string;
  icon: string;
  modifier: "sleep" | "achievement" | "notifications";
  disabled?: boolean;
}): string {
  const tabAttributes = options.action === "switch-tab" ? ` data-tab="${options.tab}" data-day-hud-nav="${options.tab}"` : "";

  return `
    <div class="day-sleep-hud__fan-slot day-sleep-hud__fan-slot--${options.modifier}">
      <button
        type="button"
        class="day-sleep-hud__fan-btn day-sleep-hud__fan-btn--${options.modifier}"
        data-action="${options.action}"
        data-day-hud-fan-btn="${options.modifier}"
        ${tabAttributes}
        aria-label="${escapeHtml(options.ariaLabel)}"
        aria-hidden="${options.open ? "false" : "true"}"
        ${options.open ? "" : 'tabindex="-1"'}
        ${options.disabled ? "disabled" : ""}
      >
        <span class="day-sleep-hud__fan-btnCore">
          <span class="day-sleep-hud__fan-btnIcon" aria-hidden="true">${options.icon}</span>
          <span class="day-sleep-hud__fan-btnLabel">${escapeHtml(options.label)}</span>
        </span>
      </button>
    </div>
  `;
}
