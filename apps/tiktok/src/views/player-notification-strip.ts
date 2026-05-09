import type { AppLocale, PlayerNotification } from "../app-types";
import { escapeHtml } from "../game-utils";
import { tr, type MessageKey } from "../i18n";

export function renderPlayerNotificationStrip(locale: AppLocale, items: readonly PlayerNotification[]): string {
  if (items.length === 0) {
    return "";
  }

  const regionAria = escapeHtml(tr(locale, "wakeNotificationRegionAria"));

  const rows = items
    .map((item, ix) => {
      const msg = escapeHtml(tr(locale, item.messageKey as MessageKey));
      return `
    <button
      type="button"
      class="player-notify-strip__btn"
      data-action="player-notification-open"
      data-notification-index="${ix}"
      data-notification-nav="${escapeHtml(item.action)}"
    >
      <span class="player-notify-strip__msg">${msg}</span>
      <span class="player-notify-strip__arrow" aria-hidden="true">→</span>
    </button>`;
    })
    .join("");

  return `
    <div class="player-notify-strip" role="region" aria-label="${regionAria}">
      ${rows}
    </div>
  `;
}
