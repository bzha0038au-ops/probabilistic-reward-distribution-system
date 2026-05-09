import topBg from "../assets/spill-job-topbg.png";
import bottomBg from "../assets/spill-job-bottombg.png";
import coinArt from "../assets/spill-job-coin.png";
import coinDetailArt from "../assets/spill-job-coindetail.png";
import cupArt from "../assets/spill-job-cup.png";
import fireIcon from "../assets/spill-job-hero3.png";
import eyeIcon from "../assets/spill-job-hero2.png";
import leafIcon from "../assets/spill-job-hero1.png";
import devilIcon from "../assets/spill-job-hero4.png";
import ballArt from "../assets/spill-job-ball.png";
import revealBallArt from "../assets/spill-job-trick.png";
import revealCoinArt from "../assets/spill-job-trick-coin.png";
import revealNullArt from "../assets/spill-job-trick-null.png";
import type { AppLocale, PlayState, ScamIntensity, SpillJobSessionState } from "../app-types";
import { escapeHtml, formatMoney } from "../game-utils";
import { getSpillJobCopy, ownerWarningFor } from "../spill-job-cups/copy";
import { ROUND_ECONOMY, SHUFFLE_DURATION_MS } from "../spill-job-cups/cup-engine";
import { NPC_ROSTER } from "../spill-job-cups/npc-roster";
import { SKILLS, SKILL_ORDER } from "../spill-job-cups/scam-skills";
import { iconEye, iconRefresh } from "./icons";

const INTENSITY_ORDER: ScamIntensity[] = ["honest", "slight", "aggressive", "impossible"];
const INTENSITY_ART: Record<ScamIntensity, string> = {
  honest: leafIcon,
  slight: eyeIcon,
  aggressive: fireIcon,
  impossible: devilIcon,
};

function walkWithLabel(locale: AppLocale, amount: number): string {
  const money = formatMoney(amount);
  return locale === "zh" ? `带着 ${money} 走` : `WALK WITH ${money}`;
}

function resolveRevealArt(state: SpillJobSessionState, slot: number): string {
  if (state.tokenCupId === slot) {
    return revealBallArt;
  }
  if (state.npcGuessId === slot) {
    return revealCoinArt;
  }
  return revealNullArt;
}

function renderHeatBar(heat: number): string {
  const pct = Math.max(0, Math.min(100, heat));
  return `
    <div class="heat-meter">
      <div class="heat-meter__bar">
        <div class="heat-meter__fill" style="width:${pct}%"></div>
      </div>
    </div>
  `;
}

function renderToleranceDots(total: number, active: number): string {
  return Array.from({ length: total }, (_, index) => {
    const filled = index < active;
    return `<span class="dossier-card__diamond${filled ? " dossier-card__diamond--filled" : ""}"></span>`;
  }).join("");
}

function renderOwnerWarning(state: SpillJobSessionState, locale: AppLocale): string {
  const warning = ownerWarningFor(state.heat, locale);
  if (!warning) {
    return "";
  }
  return `<p class="owner-warning">${escapeHtml(warning)}</p>`;
}

function renderStageHud(state: SpillJobSessionState, locale: AppLocale): string {
  const copy = getSpillJobCopy(locale);
  const shouldShowStats = state.phase !== "bet" || state.heat > 0 || state.roundIndex > 1;
  if (!shouldShowStats && !ownerWarningFor(state.heat, locale)) {
    return "";
  }
  return `
    <header class="round-chrome">
      ${shouldShowStats ? `
      <div class="round-chrome__badge">${escapeHtml(copy.headings.topStatus)}</div>
      <div class="round-chrome__row">
        <div class="round-chrome__cell">
          <span>${escapeHtml(copy.headings.dossierRound)}</span>
          <strong>#${state.roundIndex || 1}</strong>
        </div>
        <div class="round-chrome__cell">
          <span>${escapeHtml(copy.headings.dossierBet)}</span>
          <strong>${formatMoney(state.bet)}</strong>
        </div>
        <div class="round-chrome__cell">
          <span>${escapeHtml(copy.headings.dossierHeat)}</span>
          <strong>${Math.round(state.heat)}</strong>
        </div>
      </div>` : ""}
      ${renderOwnerWarning(state, locale)}
    </header>
  `;
}

function renderPatronStage(state: SpillJobSessionState, locale: AppLocale): string {
  const npc = NPC_ROSTER[state.npc.species];
  const copy = getSpillJobCopy(locale);
  const toleranceDots = npc.toleranceTier === "high" ? 3 : npc.toleranceTier === "medium" ? 2 : 1;
  const introLine = copy.introLines[state.npc.species] ?? "";
  return `
    <section
      class="patron-stage"
      data-npc-stage
      data-mood="${state.npcMood}"
      data-species="${state.npc.species}"
      style="--npc-accent:${npc.accent}"
    >
      <aside class="dossier-card">
        <div class="dossier-card__header">
          <span class="dossier-card__crown" aria-hidden="true">♛</span>
          <h2>${escapeHtml(npc.label.toUpperCase())}</h2>
        </div>
        <div class="dossier-card__mood">${escapeHtml(copy.personalityLabels[npc.personality])}</div>
        <div class="dossier-card__divider"><img src="${coinDetailArt}" alt="" aria-hidden="true"></div>
        <div class="dossier-card__stat">
          <span>${escapeHtml(copy.headings.dossierBrings)}</span>
          <strong>${formatMoney(npc.brings)}</strong>
        </div>
        <div class="dossier-card__stat">
          <span>${escapeHtml(copy.headings.dossierTolerance)}</span>
          <strong>${escapeHtml(copy.toleranceLabels[npc.toleranceTier])}</strong>
        </div>
        <div class="dossier-card__diamonds">${renderToleranceDots(3, toleranceDots)}</div>
        <div class="dossier-card__stat dossier-card__stat--stacked">
          <span>${escapeHtml(copy.headings.dossierDrunkLevel)}</span>
          ${renderHeatBar(Math.max(18, npc.drunkLevel * 26))}
        </div>
        <div class="dossier-card__footer">
          <div>
            <span>${escapeHtml(copy.headings.dossierRound)}</span>
            <strong>#${state.roundIndex || 1}</strong>
          </div>
          <div>
            <span>${escapeHtml(copy.headings.dossierBet)}</span>
            <strong>${formatMoney(state.bet)}</strong>
          </div>
          <div>
            <span>${escapeHtml(copy.headings.dossierHeat)}</span>
            <strong>${Math.round(state.heat)}</strong>
          </div>
        </div>
      </aside>
      <div class="patron-stage__hero">
        <div class="patron-stage__neon">LAST<br>POUR</div>
        <img class="patron-stage__portrait-art" src="${npc.portraitSrc}" alt="${escapeHtml(npc.label)}">
        <div class="patron-stage__cash-glow"></div>
        ${state.phase === "bet" ? "" : `<p class="patron-stage__line">${escapeHtml(introLine)}</p>`}
      </div>
    </section>
  `;
}

function renderIntensityCard(intensity: ScamIntensity, active: boolean, locale: AppLocale): string {
  const copy = getSpillJobCopy(locale);
  const card = copy.intensities[intensity];
  return `
    <button
      class="intensity-card intensity-card--${intensity}${active ? " intensity-card--active" : ""}"
      data-action="spill-job-select-intensity"
      data-intensity="${intensity}"
      type="button"
    >
      <span class="intensity-card__glow"></span>
      <img class="intensity-card__icon" src="${INTENSITY_ART[intensity]}" alt="" aria-hidden="true">
      <strong class="intensity-card__title">${escapeHtml(card.label)}</strong>
      <span class="intensity-card__multiplier">${escapeHtml(card.multiplierLabel)}</span>
      <small class="intensity-card__heat">${escapeHtml(card.heatLabel)}</small>
      ${card.lockLabel ? `<span class="intensity-card__lock" aria-hidden="true">⌁</span>` : ""}
    </button>
  `;
}

function renderIntensityGrid(state: SpillJobSessionState, locale: AppLocale): string {
  const copy = getSpillJobCopy(locale);
  return `
    <section class="dirty-play-panel">
      <div class="section-heading section-heading--center">
        <img src="${coinArt}" alt="" aria-hidden="true">
        <h3>${escapeHtml(copy.headings.dirtyTitle)}</h3>
        <img src="${coinArt}" alt="" aria-hidden="true">
      </div>
      <p class="dirty-play-panel__subtitle">${escapeHtml(copy.headings.dirtySubtitle)}</p>
      <div class="intensity-grid">
        ${INTENSITY_ORDER.map((intensity) => renderIntensityCard(intensity, state.intensity === intensity, locale)).join("")}
      </div>
    </section>
  `;
}

function renderSelectedIntensitySummary(state: SpillJobSessionState, locale: AppLocale): string {
  const copy = getSpillJobCopy(locale);
  const card = copy.intensities[state.intensity];
  const economy = ROUND_ECONOMY[state.intensity];
  return `
    <article class="selected-intensity selected-intensity--${state.intensity}">
      <img class="selected-intensity__icon" src="${INTENSITY_ART[state.intensity]}" alt="" aria-hidden="true">
      <div class="selected-intensity__body">
        <strong>${escapeHtml(card.label)}</strong>
        <span>${escapeHtml(card.multiplierLabel)} • ${escapeHtml(card.heatLabel)}</span>
      </div>
      <div class="selected-intensity__meta">
        <span>${formatMoney(economy.bet)}</span>
      </div>
    </article>
  `;
}

function renderCupStage(state: SpillJobSessionState): string {
  return `
    <section class="cup-stage" data-shuffle-stage data-stage="${state.phase}">
      <div class="cup-stage__floor"></div>
      <div class="cup-stage__mist"></div>
      <div class="cup-stage__cinematic-overlay" data-cinematic-overlay></div>
      <svg class="cup-stage__trail" data-cinematic-trail viewBox="0 0 320 180" preserveAspectRatio="none" aria-hidden="true">
        <path d="M 60 40 Q 160 -10 260 130" fill="none" stroke="url(#last-pour-grad)" stroke-width="3" stroke-linecap="round"></path>
        <defs>
          <linearGradient id="last-pour-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f6a3ff"></stop>
            <stop offset="100%" stop-color="#6e47ff"></stop>
          </linearGradient>
        </defs>
      </svg>
      <div class="cup-stage__bottle" data-cinematic-bottle aria-hidden="true">
        <span class="cup-stage__bottle-neck"></span>
        <span class="cup-stage__bottle-body">
          <img class="cup-stage__bottle-coin" src="${coinDetailArt}" alt="">
          <span class="cup-stage__bottle-label">LAST POUR</span>
        </span>
      </div>
      ${[0, 1, 2]
        .map((slot) => {
          const guessed = state.npcGuessId === slot;
          const revealed = state.cups[slot]?.revealed === true;
          const revealArt = resolveRevealArt(state, slot);
          return `
            <div
              class="cup-stage__cup"
              data-cup-id="${slot}"
              data-slot="${slot}"
              data-revealed="${revealed ? "true" : "false"}"
              ${guessed ? 'data-guessed="true"' : ""}
            >
              <img class="cup-stage__cup-state" src="${revealArt}" alt="" aria-hidden="true">
              <img class="cup-stage__cup-art" src="${cupArt}" alt="" aria-hidden="true">
              <img class="cup-stage__token" src="${ballArt}" alt="" aria-hidden="true">
              ${guessed ? `<span class="cup-stage__guess">${iconEye()}</span>` : ""}
            </div>
          `;
        })
        .join("")}
      <div class="cup-stage__vfx" data-cup-vfx aria-hidden="true"></div>
    </section>
  `;
}

function renderStagePanel(
  state: SpillJobSessionState,
  locale: AppLocale,
  options: {
    title: string;
    subtitle: string;
    body?: string;
    controls: string;
  },
): string {
  return `
    <section class="shuffle-panel">
      <div class="section-heading section-heading--center section-heading--violet">
        <img src="${coinArt}" alt="" aria-hidden="true">
        <h3>${escapeHtml(options.title)}</h3>
        <img src="${coinArt}" alt="" aria-hidden="true">
      </div>
      <p class="shuffle-panel__subtitle">${escapeHtml(options.subtitle)}</p>
      ${renderCupStage(state)}
      ${options.body ?? ""}
      <div class="cta-stack last-pour-actions">
        ${options.controls}
      </div>
    </section>
  `;
}

function renderSkillRack(state: SpillJobSessionState, locale: AppLocale): string {
  const copy = getSpillJobCopy(locale);
  const skillsAvailable = state.shuffleTimeline?.skillWindow ?? [];
  return `
    <section
      class="skill-rack"
      data-shuffle-started-at="${state.shuffleTimeline?.startedAt ?? 0}"
      data-shuffle-duration="${state.shuffleTimeline?.durationMs ?? SHUFFLE_DURATION_MS}"
    >
      <div class="skill-rack__head">
        <strong>${escapeHtml(copy.headings.skillTitle)}</strong>
        <small>${escapeHtml(copy.headings.skillSubtitle)}</small>
      </div>
      <div class="skill-rack__chips">
        ${SKILL_ORDER.map((skillId) => {
          const window = skillsAvailable.find((entry) => entry.skillId === skillId);
          const used = state.skillsUsed.includes(skillId);
          const skill = SKILLS[skillId];
          if (!window) {
            return `
              <article class="skill-chip skill-chip--locked">
                <strong>${escapeHtml(skill.label)}</strong>
                <small>Not in this round</small>
              </article>
            `;
          }
          const openSec = (window.openAtMs / 1000).toFixed(2);
          const widthSec = ((window.closeAtMs - window.openAtMs) / 1000).toFixed(2);
          return `
            <button
              class="skill-chip${used ? " skill-chip--used" : ""}"
              data-action="spill-job-arm-skill"
              data-skill-id="${skillId}"
              data-window-open="${window.openAtMs}"
              data-window-close="${window.closeAtMs}"
              style="--window-open:${openSec}s; --window-width:${widthSec}s"
              type="button"
              ${used ? "disabled" : ""}
            >
              <span class="skill-chip__pulse"></span>
              <strong>${escapeHtml(skill.label)}</strong>
              <small>${escapeHtml(skill.blurb)}</small>
              <span class="skill-chip__heat">+${skill.heatCost} heat</span>
            </button>
          `;
        }).join("")}
      </div>
    </section>
  `;
}

function renderResultCard(
  title: string,
  body: string,
  payout: string,
  tone: "win" | "caught",
): string {
  return `
    <article class="result-card result-card--${tone}">
      <h4>${escapeHtml(title)}</h4>
      <p>${escapeHtml(body)}</p>
      <strong>${escapeHtml(payout)}</strong>
    </article>
  `;
}

function renderBet(state: SpillJobSessionState, locale: AppLocale): string {
  const copy = getSpillJobCopy(locale);
  return `
    <div class="view last-pour-view last-pour-view--bet" style="--last-pour-top:url('${topBg}'); --last-pour-bottom:url('${bottomBg}');">
      ${renderStageHud(state, locale)}
      ${renderPatronStage(state, locale)}
      ${renderIntensityGrid(state, locale)}
      ${renderStagePanel(state, locale, {
        title: copy.headings.shuffleTitle,
        subtitle: copy.headings.shuffleSubtitle,
        controls: `
          <button class="main-cta last-pour-cta" data-action="spill-job-begin-shuffle">
            <span>${escapeHtml(copy.buttons.startShuffle)}</span>
          </button>
          <button class="secondary-cta last-pour-secondary" data-action="spill-job-back-bar">
            <span>${escapeHtml(copy.buttons.backToBar)}</span>
          </button>
        `,
      })}
    </div>
  `;
}

function renderShuffle(state: SpillJobSessionState, locale: AppLocale): string {
  const copy = getSpillJobCopy(locale);
  return `
    <div class="view last-pour-view last-pour-view--shuffle" style="--last-pour-top:url('${topBg}'); --last-pour-bottom:url('${bottomBg}');">
      ${renderStageHud(state, locale)}
      ${renderPatronStage(state, locale)}
      ${renderSelectedIntensitySummary(state, locale)}
      ${renderSkillRack(state, locale)}
      ${renderStagePanel(state, locale, {
        title: copy.headings.shuffleTitle,
        subtitle: copy.phaseLines.shuffle,
        controls: `
          <button class="main-cta last-pour-cta" data-action="spill-job-commit-guess">
            <span>${escapeHtml(copy.buttons.letThemGuess)}</span>
          </button>
          <button class="secondary-cta last-pour-secondary" data-action="spill-job-walk-away">
            <span>${escapeHtml(walkWithLabel(locale, state.nightCash))}</span>
          </button>
        `,
      })}
    </div>
  `;
}

function renderGuess(state: SpillJobSessionState, locale: AppLocale): string {
  const copy = getSpillJobCopy(locale);
  return `
    <div class="view last-pour-view last-pour-view--guess" style="--last-pour-top:url('${topBg}'); --last-pour-bottom:url('${bottomBg}');">
      ${renderStageHud(state, locale)}
      ${renderPatronStage(state, locale)}
      ${renderSelectedIntensitySummary(state, locale)}
      ${renderStagePanel(state, locale, {
        title: copy.headings.suspenseTitle,
        subtitle: copy.phaseLines.guess,
        body: `<article class="callout-card"><p>${escapeHtml(copy.headings.suspenseBody)}</p></article>`,
        controls: `
          <button class="main-cta last-pour-cta" data-action="spill-job-commit-guess">
            <span>${escapeHtml(copy.buttons.flipTheCups)}</span>
          </button>
          <button class="secondary-cta last-pour-secondary" data-action="spill-job-walk-away">
            <span>${escapeHtml(walkWithLabel(locale, state.nightCash))}</span>
          </button>
        `,
      })}
    </div>
  `;
}

function renderResult(state: SpillJobSessionState, locale: AppLocale): string {
  const copy = getSpillJobCopy(locale);
  const win = state.phase === "result-win";
  return `
    <div class="view last-pour-view last-pour-view--result last-pour-view--result-${win ? "win" : "caught"}" style="--last-pour-top:url('${topBg}'); --last-pour-bottom:url('${bottomBg}');">
      ${renderStageHud(state, locale)}
      ${renderPatronStage(state, locale)}
      ${renderSelectedIntensitySummary(state, locale)}
      ${renderStagePanel(state, locale, {
        title: copy.headings.shuffleTitle,
        subtitle: win ? copy.result.winTitle : copy.result.caughtTitle,
        body: renderResultCard(
          win ? copy.result.winTitle : copy.result.caughtTitle,
          state.lastResultCopy || (win ? copy.result.winBody : copy.result.caughtBody),
          `${win ? "+" : "-"}${formatMoney(Math.abs(state.lastPayout))}`,
          win ? "win" : "caught",
        ),
        controls: `
          <button class="main-cta last-pour-cta" data-action="spill-job-next-round">
            <span>${escapeHtml(copy.buttons.pourAnother)}</span>
          </button>
          <button class="secondary-cta last-pour-secondary" data-action="spill-job-walk-away">
            <span>${escapeHtml(walkWithLabel(locale, state.nightCash))}</span>
          </button>
        `,
      })}
    </div>
  `;
}

function renderWalkAway(state: SpillJobSessionState, locale: AppLocale): string {
  const copy = getSpillJobCopy(locale);
  return `
    <div class="view last-pour-view last-pour-view--result last-pour-view--result-win" style="--last-pour-top:url('${topBg}'); --last-pour-bottom:url('${bottomBg}');">
      ${renderStageHud(state, locale)}
      ${renderPatronStage(state, locale)}
      ${renderStagePanel(state, locale, {
        title: copy.result.walkTitle,
        subtitle: copy.phaseLines.walkAway,
        body: renderResultCard(copy.result.walkTitle, state.lastResultCopy || copy.result.walkBody, formatMoney(state.nightCash), "win"),
        controls: `
          <button class="main-cta last-pour-cta" data-action="spill-job-play-again">
            <span class="main-cta__icon">${iconRefresh()}</span>
            <span>${escapeHtml(copy.buttons.runItAgain)}</span>
          </button>
          <button class="secondary-cta last-pour-secondary" data-action="spill-job-back-bar">
            <span>${escapeHtml(copy.buttons.backToBar)}</span>
          </button>
        `,
      })}
    </div>
  `;
}

function renderBustOut(state: SpillJobSessionState, locale: AppLocale): string {
  const copy = getSpillJobCopy(locale);
  return `
    <div class="view last-pour-view last-pour-view--result last-pour-view--result-caught" style="--last-pour-top:url('${topBg}'); --last-pour-bottom:url('${bottomBg}');">
      ${renderStageHud(state, locale)}
      ${renderPatronStage(state, locale)}
      ${renderStagePanel(state, locale, {
        title: copy.result.bustTitle,
        subtitle: copy.phaseLines.bustOut,
        body: renderResultCard(copy.result.bustTitle, state.lastResultCopy || copy.result.bustBody, "$0", "caught"),
        controls: `
          <button class="main-cta last-pour-cta" data-action="spill-job-play-again">
            <span class="main-cta__icon">${iconRefresh()}</span>
            <span>${escapeHtml(copy.buttons.openAgain)}</span>
          </button>
          <button class="secondary-cta last-pour-secondary" data-action="spill-job-back-bar">
            <span>${escapeHtml(copy.buttons.backToBar)}</span>
          </button>
        `,
      })}
    </div>
  `;
}

export function renderSpillJobCupsView(play: PlayState, locale: AppLocale): string {
  const state = play.spillJob;
  if (!state) {
    const copy = getSpillJobCopy(locale);
    return `
      <div class="view last-pour-view last-pour-view--bet" style="--last-pour-top:url('${topBg}'); --last-pour-bottom:url('${bottomBg}');">
        <article class="callout-card">
          <p>${escapeHtml(copy.headings.shuffleSubtitle)}</p>
        </article>
        <button class="main-cta last-pour-cta" data-action="spill-job-play-again">
          <span>${escapeHtml(copy.buttons.startShuffle)}</span>
        </button>
      </div>
    `;
  }

  switch (state.phase) {
    case "bet":
      return renderBet(state, locale);
    case "shuffle":
      return renderShuffle(state, locale);
    case "guess":
      return renderGuess(state, locale);
    case "result-win":
    case "result-caught":
      return renderResult(state, locale);
    case "walk-away":
      return renderWalkAway(state, locale);
    case "bust-out":
      return renderBustOut(state, locale);
  }
}
