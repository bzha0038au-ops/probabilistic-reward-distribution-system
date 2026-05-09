import type { AppLocale, SlotMachineState, SlotNpcLine, SlotTier } from "../app-types";
import { escapeHtml } from "../game-utils";
import {
  interpolate,
  tr,
  trSpinMainLabel,
  trStageHint,
  trTier,
} from "../i18n";
import { payoutForTier, SLOT_BET_STEP } from "../slot-machine/logic";
import { canContinueResult, canSpin } from "../slot-machine/flow";

import gatchaTopBg from "../assets/gatcha-topbg.png";
import gatchaRewardBg from "../assets/gatcha-rewardbg.png";
import gatchaHero1 from "../assets/gatcha-hero1.png";
import gatchaHero2 from "../assets/gatcha-hero2.png";
import gatchaHero3 from "../assets/gatcha-hero3.png";
import gatchaBox from "../assets/gatcha-box.png";
import gatchaIcon1 from "../assets/gatcha-icon1.png";
import gatchaIcon2 from "../assets/gatcha-icon2.png";
import gatchaIcon3 from "../assets/gatcha-icon3.png";

interface GatchaViewOptions {
  slot: SlotMachineState;
  locale: AppLocale;
  freeSlotSpins: number;
  gameplayReady: boolean;
  cash: number;
}

export function resolveGatchaToastMessage(
  slot: SlotMachineState,
  gameplayReady: boolean,
  statusMessage: string,
): string | null {
  if (slot.toastError || !gameplayReady) {
    return slot.toastError ?? statusMessage;
  }

  return null;
}

export function renderGatchaView(options: GatchaViewOptions): string {
  const { slot, locale, freeSlotSpins, gameplayReady, cash } = options;
  const spinEnabled =
    gameplayReady &&
    canSpin(slot, freeSlotSpins) &&
    (slot.phase === "ready" || slot.phase === "next_spin");
  const showContinue = gameplayReady && canContinueResult(slot);
  const tier = slot.lockedTier;

  const fxJackpot = tier === "jackpot" && slot.phase === "result";
  const fxBig = tier === "big" && slot.phase === "result";
  const cabinetSpin = slot.reelsSpinning ? " slot-machine__cabinet--spinning" : "";
  const cabinetJp = fxJackpot ? " slot-machine__cabinet--jackpot" : "";

  const tierPayout =
    slot.phase === "result" && tier && slot.committedBet !== null
      ? payoutForTier(tier, slot.committedBet)
      : 0;

  const tierResultModalShowing = shouldShowSlotTierResultModal(slot.phase, tier);

  const historyRows = slot.history.slice(0, 6);
  const totalSpins = slot.history.length;
  const jackpotHits = slot.history.filter((row) => row.tier === "jackpot").length;
  const bestSpinPayout = slot.history.reduce((max, row) => Math.max(max, row.payoutCoins), 0);
  const dailyBonusGoal = 3;
  const dailyBonusProgress = Math.min(dailyBonusGoal, totalSpins);
  const jackpotAmount = Math.max(5000, Math.round(cash * 250));
  const nextFreeSpin = formatFreeSpinCountdown(locale, freeSlotSpins);
  const quickBetStep = SLOT_BET_STEP * 5;
  const missions = [
    {
      asset: gatchaHero1,
      title: tr(locale, "gatchaMission1Title"),
      body: tr(locale, "gatchaMission1Body"),
      progressValue: Math.min(bestSpinPayout, 10_000),
      progressTarget: 10_000,
      reward: 10,
      rewardIcon: gatchaIcon1,
      accentClass: "gatcha-mission__barFill--violet",
    },
    {
      asset: gatchaHero2,
      title: tr(locale, "gatchaMission2Title"),
      body: tr(locale, "gatchaMission2Body"),
      progressValue: Math.min(jackpotHits, 1),
      progressTarget: 1,
      reward: 20,
      rewardIcon: gatchaIcon2,
      accentClass: "gatcha-mission__barFill--plum",
    },
    {
      asset: gatchaHero3,
      title: tr(locale, "gatchaMission3Title"),
      body: tr(locale, "gatchaMission3Body"),
      progressValue: Math.min(totalSpins, 50),
      progressTarget: 50,
      reward: 15,
      rewardIcon: gatchaIcon3,
      accentClass: "gatcha-mission__barFill--orchid",
    },
  ] as const;

  return `
    <div class="view info-view gatcha-view" data-view-root="gatcha">
      <div class="gatcha-view__phaser" data-phaser-host="gatcha" aria-hidden="true"></div>
      <section class="gatcha-stage">
        <div class="slot-machine slot-machine--pachinko${
          fxJackpot ? " slot-machine--shake-hard" : fxBig ? " slot-machine--shake" : ""
        }" aria-live="polite">
          <div class="slot-machine__halo" aria-hidden="true"></div>
          <div class="slot-machine__cabinet${cabinetSpin}${cabinetJp}">
            <img class="gatcha-stage__cabinetArt" src="${gatchaTopBg}" alt="" decoding="async" />
            <div data-gatcha-npc-mount class="gatcha-stage__npcMount">${renderNpcLine(locale, slot.lastNpcLine)}</div>
            <div class="gatcha-stage__cabinetOverlay">
              <div class="slot-machine__body">
                <div class="slot-machine__bezel">
                  <div class="slot-machine__glass">
                    <div class="slot-machine__payline${paylineGlowClass(slot)}" aria-hidden="true"></div>
                    <div
                      class="slot-machine__reels slot-machine__reels--phaser-grid"
                      aria-label="Slot reels"
                    >
                      <div
                        class="slot-machine__reel-phaser"
                        data-phaser-host="gatcha-reel"
                        data-reel-index="0"
                        aria-label="Reel 1"
                      ></div>
                      <div
                        class="slot-machine__reel-phaser"
                        data-phaser-host="gatcha-reel"
                        data-reel-index="1"
                        aria-label="Reel 2"
                      ></div>
                      <div
                        class="slot-machine__reel-phaser"
                        data-phaser-host="gatcha-reel"
                        data-reel-index="2"
                        aria-label="Reel 3"
                      ></div>
                    </div>
                  </div>
                </div>
              </div>

              <div
                class="slot-machine__arm slot-machine__spin${spinEnabled ? "" : " slot-machine__arm--disabled"}"
                role="group"
                aria-label="${escapeHtml(tr(locale, "slotArmGroupAria"))}"
                aria-disabled="${spinEnabled ? "false" : "true"}"
              >
                <aside class="slot-machine__side-rail" aria-hidden="true">
                  ${[0, 1, 2, 3, 4].map(() => `<span class="slot-machine__ball"></span>`).join("")}
                </aside>
                <div class="slot-machine__arm-track">
                  <span class="slot-machine__arm-target" aria-hidden="true">›››</span>
                  <div
                    class="slot-machine__arm-thumb"
                    role="slider"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow="0"
                    aria-label="${escapeHtml(spinMainLabel(slot, locale))}"
                    tabindex="${spinEnabled ? "0" : "-1"}"
                  >
                    <span class="slot-machine__arm-knob" aria-hidden="true"></span>
                    <span class="slot-machine__arm-label">${escapeHtml(spinMainLabel(slot, locale))}</span>
                  </div>
                </div>
              </div>
            </div>

            ${
              showContinue || slot.phase === "next_spin"
                ? `<div class="slot-result-dash${tierResultModalShowing ? " slot-result-dash--tier-modal" : ""}">${resultSummaryHtml(slot.phase, tier, tierPayout, locale)}</div>`
                : `<div class="slot-result-dash slot-result-dash--idle">${escapeHtml(stageHint(slot.phase, locale))}</div>`
            }
          </div>

          <div data-slot-tier-modal-mount class="slot-tier-modal-mount">${
            tierResultModalShowing && tier !== null
              ? renderSlotTierResultModal(locale, tier, tierPayout)
              : ""
          }</div>
        </div>

        <section class="gatcha-stage__betSection" aria-label="${escapeHtml(tr(locale, "gatchaBet"))}">
          <div class="gatcha-bet-rail">
            <div class="slot-hud-chip gatcha-bet-rail__chip">
              <span class="slot-hud-chip__label">${escapeHtml(tr(locale, "gatchaBet"))}</span>
              <strong class="slot-hud-chip__value" data-slot-bet>${escapeHtml(formatWholeNumber(slot.bet))}</strong>
            </div>
            <div class="slot-bet-cluster gatcha-bet-rail__controls">
              <button type="button" class="slot-chip-btn" data-action="slot-bet-dec" data-bet-steps="${SLOT_BET_STEP}">
                −${SLOT_BET_STEP}
              </button>
              <button type="button" class="slot-chip-btn" data-action="slot-bet-inc" data-bet-steps="${SLOT_BET_STEP}">
                +${SLOT_BET_STEP}
              </button>
              <button type="button" class="slot-chip-btn" data-action="slot-bet-inc" data-bet-steps="${quickBetStep}">
                +${quickBetStep}
              </button>
              <button type="button" class="slot-chip-btn slot-chip-btn--accent" data-action="slot-bet-max">
                MAX
              </button>
            </div>
          </div>
        </section>

        <div class="gatcha-stage__timer">
          <span class="gatcha-stage__timerLabel">${escapeHtml(tr(locale, "gatchaNextFreeSpin"))}</span>
          <strong>${escapeHtml(nextFreeSpin)}</strong>
        </div>

        <div data-gatcha-continue-mount class="gatcha-stage__continueMount">${
          showContinue && !tierResultModalShowing
            ? `<button type="button" class="slot-continue-btn" data-action="slot-continue">${escapeHtml(tr(locale, "gatchaContinue"))}</button>`
            : ""
        }</div>
      </section>

      <section class="gatcha-dashboard">
        <article class="gatcha-card gatcha-card--jackpot">
          <div class="gatcha-card__heading">
            <span class="gatcha-card__headingLine" aria-hidden="true"></span>
            <h2>${escapeHtml(tr(locale, "gatchaTodaysJackpot"))}</h2>
            <span class="gatcha-card__headingLine" aria-hidden="true"></span>
          </div>
          <div class="gatcha-jackpot">
            <img class="gatcha-jackpot__art" src="${gatchaRewardBg}" alt="" decoding="async" />
            <strong class="gatcha-jackpot__value">${escapeHtml(formatWholeMoney(jackpotAmount))}</strong>
          </div>
        </article>

        <article class="gatcha-card gatcha-card--bonus">
          <div class="gatcha-bonus">
            <div class="gatcha-bonus__copy">
              <h2>${escapeHtml(tr(locale, "gatchaDailyBonus"))}</h2>
              <div class="gatcha-bonus__goalRow">
                <p>${escapeHtml(tr(locale, "gatchaDailyBonusGoal"))}</p>
                <strong>${dailyBonusProgress} / ${dailyBonusGoal}</strong>
              </div>
            </div>
            <img class="gatcha-bonus__chest" src="${gatchaBox}" alt="" decoding="async" />
            <div class="gatcha-bonus__reward">
              <span>${escapeHtml(tr(locale, "gatchaDailyBonusReward"))}</span>
              <img src="${gatchaIcon1}" alt="" decoding="async" />
            </div>
          </div>
        </article>
      </section>

      <section class="gatcha-card gatcha-card--missions">
        <div class="gatcha-card__heading gatcha-card__heading--centered">
          <span class="gatcha-card__headingLine" aria-hidden="true"></span>
          <h2>${escapeHtml(tr(locale, "gatchaMissionHeader"))}</h2>
          <span class="gatcha-card__headingLine" aria-hidden="true"></span>
        </div>
        <div class="gatcha-missionList">
          ${missions
            .map((mission) =>
              renderMissionRow(
                mission.asset,
                mission.title,
                mission.body,
                mission.progressValue,
                mission.progressTarget,
                mission.reward,
                mission.rewardIcon,
                mission.accentClass,
              ),
            )
            .join("")}
        </div>
      </section>

      <div data-gatcha-history-mount class="gatcha-view__historyMount">${
        historyRows.length > 0 ? renderHistoryBlock(slot, locale, historyRows) : ""
      }</div>
    </div>
  `;
}

function renderMissionRow(
  asset: string,
  title: string,
  body: string,
  progressValue: number,
  progressTarget: number,
  reward: number,
  rewardIcon: string,
  accentClass: string,
): string {
  const pct = progressTarget <= 0 ? 0 : Math.max(0, Math.min(100, (progressValue / progressTarget) * 100));
  return `
    <article class="gatcha-mission">
      <img class="gatcha-mission__asset" src="${asset}" alt="" decoding="async" />
      <div class="gatcha-mission__copy">
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(body)}</p>
      </div>
      <div class="gatcha-mission__progress">
        <div class="gatcha-mission__bar">
          <span class="gatcha-mission__barFill ${accentClass}" style="width:${pct.toFixed(2)}%"></span>
        </div>
        <strong>${escapeHtml(formatWholeNumber(progressValue))} / ${escapeHtml(formatWholeNumber(progressTarget))}</strong>
      </div>
      <div class="gatcha-mission__reward">
        <img src="${rewardIcon}" alt="" decoding="async" />
        <span>${reward}</span>
      </div>
    </article>
  `;
}

function renderHistoryBlock(
  slot: SlotMachineState,
  locale: AppLocale,
  historyRows: SlotMachineState["history"],
): string {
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

export function stageHint(phase: SlotMachineState["phase"], locale: AppLocale): string {
  return trStageHint(locale, phase);
}

export function shouldShowSlotTierResultModal(
  phase: SlotMachineState["phase"],
  tier: SlotTier | null,
): boolean {
  return phase === "result" && tier !== null;
}

export function renderSlotTierResultModal(locale: AppLocale, tier: SlotTier, payout: number): string {
  const payoutLine =
    payout <= 0 ? tr(locale, "slotNoCredit") : interpolate(tr(locale, "slotQueuedCoins"), { n: payout });
  const headingId = `slot-tier-modal-heading-${tier}`;

  return `
    <div class="slot-lose-modal" role="dialog" aria-modal="true" aria-labelledby="${headingId}">
      <button
        type="button"
        class="slot-lose-modal__scrim"
        data-action="slot-continue"
        aria-label="${escapeHtml(tr(locale, "gatchaContinue"))}"
      ></button>
      <div class="slot-lose-modal__sheet">
        <div class="slot-tier-card tier-display--${tier} slot-lose-modal__card" id="${headingId}">
          <div class="slot-tier-card__badge">${escapeHtml(trTier(locale, tier))}</div>
          <div class="slot-tier-card__payout">${escapeHtml(payoutLine)}</div>
          <div class="slot-tier-card__sub">${escapeHtml(tr(locale, "slotDebitNote"))}</div>
        </div>
        <button type="button" class="slot-lose-modal__cta slot-continue-btn" data-action="slot-continue">
          ${escapeHtml(tr(locale, "gatchaContinue"))}
        </button>
      </div>
    </div>
  `;
}

export function resultSummaryHtml(
  phase: SlotMachineState["phase"],
  _tier: SlotTier | null,
  _payout: number,
  locale: AppLocale,
): string {
  if (phase === "next_spin") {
    return `<span class="slot-result-line">${escapeHtml(tr(locale, "slotRoundSettled"))}</span>`;
  }

  return "";
}

export function paylineGlowClass(slot: SlotMachineState): string {
  if ((slot.phase === "result" || slot.phase === "next_spin") && slot.lockedTier && slot.lockedTier !== "lose") {
    switch (slot.lockedTier) {
      case "jackpot":
        return " slot-machine__payline--jackpot";
      case "big":
        return " slot-machine__payline--big";
      default:
        return " slot-machine__payline--small";
    }
  }

  return "";
}

export function spinMainLabel(slot: SlotMachineState, locale: AppLocale): string {
  return trSpinMainLabel(locale, slot);
}

export function renderNpcLine(locale: AppLocale, line: SlotNpcLine | null): string {
  if (!line) {
    return "";
  }

  const template = tr(locale, line.key);
  const text = line.vars ? interpolate(template, line.vars) : template;

  return `<p class="slot-npc-line">${escapeHtml(text)}</p>`;
}

function formatWholeMoney(amount: number): string {
  return `$${formatWholeNumber(amount)}`;
}

function formatWholeNumber(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.round(amount)));
}

function formatFreeSpinCountdown(locale: AppLocale, freeSlotSpins: number): string {
  if (freeSlotSpins > 0) {
    return tr(locale, "gatchaReadyNow");
  }

  const blockMs = 3 * 60 * 60 * 1000;
  const remainingMs = blockMs - (Date.now() % blockMs);
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
