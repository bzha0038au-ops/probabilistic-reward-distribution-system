/**
 * DOM card row + deck-shoe markup for `#/play/blackjack/table`.
 *
 * We render cards as plain DOM (instead of through Phaser) so the
 * post-render `blackjack-anim-controller` can drive entrance + flip
 * animations via the Web Animations API.
 *
 * Each card carries a stable `data-card-key` (`<seat>:<index>`) and the
 * current face-down state, which lets the animation controller diff
 * between renders and only animate genuinely new cards (or the hole-card
 * flip).
 */
import type { Card } from "../app-types";

type Seat = "dealer" | "player";

const SUIT_GLYPH: Record<Card["suit"], string> = {
  hearts: "♥",
  spades: "♠",
  diamonds: "♦",
  clubs: "♣",
};

function isRedSuit(suit: Card["suit"]): boolean {
  return suit === "hearts" || suit === "diamonds";
}

function renderCardFace(card: Card): string {
  const colorClass = isRedSuit(card.suit) ? "bj-card__face--red" : "bj-card__face--black";
  const suit = SUIT_GLYPH[card.suit];
  const rank = card.rank;
  return `
    <div class="bj-card__face ${colorClass}">
      <span class="bj-card__corner bj-card__corner--tl">
        <strong>${rank}</strong>
        <em>${suit}</em>
      </span>
      <span class="bj-card__pip" aria-hidden="true">${suit}</span>
      <span class="bj-card__corner bj-card__corner--br">
        <strong>${rank}</strong>
        <em>${suit}</em>
      </span>
    </div>
  `;
}

function renderCardBack(): string {
  return `
    <div class="bj-card__face bj-card__face--back" aria-hidden="true">
      <span class="bj-card__back-frame">
        <span class="bj-card__back-mark">★</span>
      </span>
    </div>
  `;
}

function renderBlackjackCard(seat: Seat, index: number, card: Card): string {
  const faceDown = card.faceDown === true;
  const key = `${seat}:${index}`;
  const classes = ["bj-card", `bj-card--${seat}`];
  if (faceDown) {
    classes.push("bj-card--face-down");
  }

  return `
    <div
      class="${classes.join(" ")}"
      data-card-key="${key}"
      data-face-down="${faceDown ? "1" : "0"}"
      data-seat="${seat}"
      data-card-index="${index}"
      style="--bj-card-index:${index};"
      role="img"
      aria-label="${faceDown ? "Face-down card" : `${card.rank} of ${card.suit}`}"
    >
      <div class="bj-card__inner">
        ${renderCardFace(card)}
        ${renderCardBack()}
      </div>
    </div>
  `;
}

export function renderBlackjackHand(seat: Seat, cards: readonly Card[]): string {
  const cardMarkup = cards.map((card, index) => renderBlackjackCard(seat, index, card)).join("");
  const empty = cards.length === 0 ? "<div class=\"bj-hand__empty\" aria-hidden=\"true\"></div>" : "";
  return `
    <div class="bj-hand bj-hand--${seat}" data-bj-hand="${seat}" data-card-count="${cards.length}">
      ${cardMarkup}
      ${empty}
    </div>
  `;
}

/** Decorative deck shoe in the felt corner — origin point for deal-in animation. */
export function renderBlackjackDeckShoe(): string {
  return `
    <div class="bj-deck-shoe" data-bj-deck-shoe aria-hidden="true">
      <span class="bj-deck-shoe__card"></span>
      <span class="bj-deck-shoe__card"></span>
      <span class="bj-deck-shoe__card"></span>
      <span class="bj-deck-shoe__label">SHOE</span>
    </div>
  `;
}
