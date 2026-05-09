import type { AppLocale, AppState } from "../app-types";
import { escapeHtml, formatMoney } from "../game-utils";
import { interpolate, tr, trSpinMainLabel, trStageHint, trTier } from "../i18n";
import { payoutForTier } from "../slot-machine/logic";
import { canAdjustBet, canContinueResult, canSpin } from "../slot-machine/flow";
import {
  paylineGlowClass,
  resolveGatchaToastMessage,
  renderNpcLine,
  renderSlotTierResultModal,
  resultSummaryHtml,
  shouldShowSlotTierResultModal,
  spinMainLabel,
} from "./gatcha-view";
import { renderShellBalanceReadout } from "./layout";

function renderHistoryMarkup(slot: AppState["gatchaSlot"], locale: AppLocale): string {
  const historyRows = slot.history.slice(0, 6);
  if (historyRows.length === 0) {
    return "";
  }

  return `
            <details class="slot-history">
              <summary>${escapeHtml(tr(locale, "gatchaLedger"))} (${slot.history.length})</summary>
              <ul class="slot-history__list">
                ${historyRows
                  .map(
                    (r) =>
                      `<li><span>${escapeHtml(r.spinId.slice(0, 14))}</span>` +
                      `<span>${escapeHtml(tr(locale, "gatchaBetArrow"))} ${r.bet} → +${r.payoutCoins}</span>` +
                      `<span class="tier tier--${r.tier}">${escapeHtml(trTier(locale, r.tier))}</span></li>`,
                  )
                  .join("")}
              </ul>
            </details>`;
}

/** DOM-only refresh while staying on \`#/gatcha\` — avoids full \`innerHTML\` + Phaser teardown per click. */
export function patchGatchaViewDom(appRoot: HTMLElement, state: AppState): void {
  const root = appRoot.querySelector<HTMLElement>('[data-view-root="gatcha"]');
  if (root === null) {
    return;
  }

  const { locale } = state;
  const slot = state.gatchaSlot;
  const gameplayReady = state.live.authStatus === "ready";
  const tier = slot.lockedTier;
  const showContinue = gameplayReady && canContinueResult(slot);
  const tierResultModalShowing = shouldShowSlotTierResultModal(slot.phase, tier);
  const tierPayout =
    slot.phase === "result" && tier && slot.committedBet !== null
      ? payoutForTier(tier, slot.committedBet)
      : 0;

  const shellSecondaryToastMount = appRoot.querySelector<HTMLElement>("[data-shell-secondary-toast-mount]");
  if (shellSecondaryToastMount !== null) {
    const toastMessage = resolveGatchaToastMessage(slot, gameplayReady, state.live.dashboardMessage);
    shellSecondaryToastMount.innerHTML = toastMessage
      ? `<div class="app-shell__toast app-shell__toast--secondary${
          state.toastMessage ? " app-shell__toast--stacked" : ""
        } slot-toast--error" role="status" aria-live="polite">${escapeHtml(toastMessage)}</div>`
      : "";
  }

  const betEl = root.querySelector<HTMLElement>("[data-slot-bet]");
  if (betEl !== null) {
    betEl.textContent = String(slot.bet);
  }

  const betLocked = !gameplayReady || !canAdjustBet(slot);
  const betCluster = root.querySelector<HTMLElement>(".slot-bet-cluster");
  if (betCluster !== null) {
    betCluster.classList.toggle("slot-bet-cluster--locked", betLocked);
    betCluster
      .querySelectorAll<HTMLButtonElement>(
        '[data-action="slot-bet-inc"], [data-action="slot-bet-dec"], [data-action="slot-bet-max"]',
      )
      .forEach((btn) => {
        btn.disabled = betLocked;
      });
  }

  const fxJackpot = tier === "jackpot" && slot.phase === "result";
  const fxBig = tier === "big" && slot.phase === "result";

  const machine = root.querySelector<HTMLElement>(".slot-machine.slot-machine--pachinko");
  if (machine !== null) {
    machine.classList.toggle("slot-machine--shake-hard", fxJackpot);
    machine.classList.toggle("slot-machine--shake", fxBig && !fxJackpot);
  }

  const cabinet = root.querySelector<HTMLElement>(".slot-machine__cabinet");
  if (cabinet !== null) {
    cabinet.classList.toggle("slot-machine__cabinet--spinning", slot.reelsSpinning);
    cabinet.classList.toggle("slot-machine__cabinet--jackpot", fxJackpot);
  }

  const payline = root.querySelector<HTMLElement>(".slot-machine__payline");
  if (payline !== null) {
    payline.className = ("slot-machine__payline" + paylineGlowClass(slot)).trim();
  }

  const npcMount = root.querySelector<HTMLElement>("[data-gatcha-npc-mount]");
  if (npcMount !== null) {
    npcMount.innerHTML = renderNpcLine(locale, slot.lastNpcLine);
  }

  const dash = root.querySelector<HTMLElement>(".slot-result-dash");
  if (dash !== null) {
    const showContinueFlow = showContinue || slot.phase === "next_spin";
    dash.classList.toggle("slot-result-dash--idle", !showContinueFlow);
    dash.classList.toggle(
      "slot-result-dash--tier-modal",
      Boolean(tierResultModalShowing && showContinueFlow),
    );
    dash.innerHTML = showContinueFlow
      ? resultSummaryHtml(slot.phase, tier, tierPayout, locale)
      : escapeHtml(trStageHint(locale, slot.phase));
  }

  const spinArm = root.querySelector<HTMLElement>(".slot-machine__arm.slot-machine__spin");
  const spinThumb = root.querySelector<HTMLElement>(".slot-machine__arm-thumb");
  const spinEnabled =
    gameplayReady &&
    canSpin(slot, state.hubEngagement.freeSlotSpins) &&
    (slot.phase === "ready" || slot.phase === "next_spin");
  if (spinArm !== null) {
    spinArm.classList.toggle("slot-machine__arm--disabled", !spinEnabled);
    spinArm.setAttribute("aria-disabled", spinEnabled ? "false" : "true");
  }
  if (spinThumb !== null) {
    const sl = spinMainLabel(slot, locale);
    spinThumb.setAttribute("aria-label", sl);
    spinThumb.tabIndex = spinEnabled ? 0 : -1;
    const lbl = spinThumb.querySelector<HTMLElement>(".slot-machine__arm-label");
    if (lbl !== null) {
      lbl.textContent = sl;
    }

    if (!spinThumb.classList.contains("slot-machine__arm-thumb--dragging")) {
      spinThumb.style.transform = "";
      spinThumb.setAttribute("aria-valuenow", "0");
      spinThumb.style.removeProperty("--slot-joy-knob-shift-x");
      spinThumb.style.removeProperty("--slot-joy-knob-shift-y");
      spinThumb.style.removeProperty("--slot-joy-base-shift-x");
      spinThumb.style.removeProperty("--slot-joy-shadow-shift-x");
      spinThumb.style.removeProperty("--slot-joy-base-rotate");
      spinThumb.style.removeProperty("--slot-joy-shadow-rotate");
      spinThumb.style.removeProperty("--slot-joy-knob-rotate");
    }
  }

  const continueMount = root.querySelector<HTMLElement>("[data-gatcha-continue-mount]");
  if (continueMount !== null) {
    continueMount.innerHTML =
      showContinue && !tierResultModalShowing
        ? `<button type="button" class="slot-continue-btn" data-action="slot-continue">${escapeHtml(tr(locale, "gatchaContinue"))}</button>`
        : "";
  }

  const tierModalMount = root.querySelector<HTMLElement>("[data-slot-tier-modal-mount]");
  if (tierModalMount !== null) {
    tierModalMount.innerHTML =
      tierResultModalShowing && tier !== null ? renderSlotTierResultModal(locale, tier, tierPayout) : "";
  }

  const historyMount = root.querySelector<HTMLElement>("[data-gatcha-history-mount]");
  if (historyMount !== null) {
    historyMount.innerHTML = renderHistoryMarkup(slot, locale);
  }

  const shellBal = appRoot.querySelector<HTMLElement>("[data-shell-balance]");
  const shellBalWrap = appRoot.querySelector<HTMLElement>(".app-shell__balance");
  if (
    shellBal !== null &&
    shellBalWrap !== null &&
    state.activeTab === "gatcha"
  ) {
    const amountLabel = formatMoney(Math.max(0, Math.round(state.cash)));
    shellBal.innerHTML = renderShellBalanceReadout(amountLabel);
    shellBalWrap.setAttribute(
      "aria-label",
      interpolate(tr(locale, "appShellBalanceAria"), { amount: amountLabel }),
    );
  }
}
