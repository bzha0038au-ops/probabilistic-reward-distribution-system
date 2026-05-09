/**
 * Drives the visual deal/flip animations on `#/play/blackjack/table`.
 *
 * The render-controller rebuilds the entire DOM on every state change, so
 * naive CSS keyframes would replay on every render. To avoid that we keep a
 * module-scoped registry of which `data-card-key` we have already animated
 * (and what its last `faceDown` state was). After each render we compute
 * deltas and use the Web Animations API to animate only:
 *   - newly-dealt cards (entrance from the deck shoe)
 *   - hole cards that just flipped face-up
 *
 * The registry is reset whenever the player leaves the seated felt (back to
 * the hall, walked away, exited venue).
 */
import type { AppState } from "../app-types";
import { cancelBlackjackTimers } from "../blackjack/dealer-flow";

interface CardAnimRecord {
  faceDown: boolean;
}

const registry = new Map<string, CardAnimRecord>();

function reset(): void {
  registry.clear();
}

function animateCardIn(card: HTMLElement, dx: number, dy: number, delayMs: number): void {
  if (typeof card.animate !== "function") {
    return;
  }

  card.style.opacity = "0";
  card.animate(
    [
      {
        transform: `translate(${dx}px, ${dy}px) rotate(-18deg) scale(0.5)`,
        opacity: 0,
      },
      {
        transform: `translate(${dx * 0.35}px, ${dy * 0.35}px) rotate(-9deg) scale(0.75)`,
        opacity: 1,
        offset: 0.55,
      },
      {
        transform: "translate(0px, 0px) rotate(0deg) scale(1)",
        opacity: 1,
      },
    ],
    {
      duration: 420,
      delay: delayMs,
      fill: "both",
      easing: "cubic-bezier(0.22, 0.78, 0.32, 1)",
    },
  );

  // Make sure we also clear the inline opacity once the animation lands so a
  // subsequent style override (e.g. the result-state card highlight) wins.
  window.setTimeout(() => {
    card.style.opacity = "";
  }, 420 + delayMs + 40);
}

function animateHoleFlip(card: HTMLElement): void {
  const inner = card.querySelector<HTMLElement>(".bj-card__inner");
  if (!inner || typeof inner.animate !== "function") {
    return;
  }

  inner.animate(
    [
      { transform: "rotateY(180deg)" },
      { transform: "rotateY(90deg)", offset: 0.5 },
      { transform: "rotateY(0deg)" },
    ],
    {
      duration: 460,
      fill: "both",
      easing: "cubic-bezier(0.4, 0.0, 0.2, 1)",
    },
  );
}

function deckOriginDelta(card: HTMLElement, host: HTMLElement | null): { dx: number; dy: number } {
  const fallback = { dx: 110, dy: -130 };
  if (!host) {
    return fallback;
  }

  const shoe = host.querySelector<HTMLElement>("[data-bj-deck-shoe]");
  if (!shoe) {
    return fallback;
  }

  const cardRect = card.getBoundingClientRect();
  const shoeRect = shoe.getBoundingClientRect();
  if (cardRect.width === 0 || shoeRect.width === 0) {
    return fallback;
  }

  const dx = shoeRect.left + shoeRect.width / 2 - (cardRect.left + cardRect.width / 2);
  const dy = shoeRect.top + shoeRect.height / 2 - (cardRect.top + cardRect.height / 2);
  return { dx, dy };
}

/**
 * Should be called from the render controller AFTER the DOM has been rebuilt
 * for the seated table view. Idempotent and safe to call when the table is
 * not currently in view (it just resets state in that case).
 */
export function syncBlackjackTableAnimations(appRoot: HTMLElement, state: AppState): void {
  const seated =
    state.activeTab === "play" &&
    state.play.stage === "blackjack" &&
    state.play.blackjackVenuePhase === "seated";

  if (!seated) {
    // Player has left the felt (back to hall, walked away, or switched tabs).
    // Drop the deal-in registry and cancel any in-flight dealer timers so
    // they don't try to mutate state we're no longer rendering.
    if (registry.size > 0) {
      cancelBlackjackTimers();
    }
    reset();
    return;
  }

  const felt = appRoot.querySelector<HTMLElement>(".bj-felt");
  if (!felt) {
    return;
  }

  const cards = Array.from(felt.querySelectorAll<HTMLElement>("[data-card-key]"));

  // Detect "new round" — both hands empty implies we just wiped from the
  // previous round, so any registry entries are stale.
  const playerCount = state.play.yoyoCards.length;
  const dealerCount = state.play.rexCards.length;
  if (playerCount === 0 && dealerCount === 0) {
    registry.clear();
    return;
  }

  // Group new cards per seat to compute a per-seat stagger.
  const newPerSeat: Record<string, number> = { dealer: 0, player: 0 };

  for (const card of cards) {
    const key = card.dataset.cardKey ?? "";
    const seat = card.dataset.seat ?? "";
    const faceDown = card.dataset.faceDown === "1";
    if (!key) {
      continue;
    }

    const prior = registry.get(key);

    if (!prior) {
      // Newly-dealt card: animate it in from the deck shoe.
      const indexInSeat = newPerSeat[seat] ?? 0;
      newPerSeat[seat] = indexInSeat + 1;
      const delay = indexInSeat * 90 + (seat === "player" ? 60 : 0);
      const { dx, dy } = deckOriginDelta(card, felt);
      animateCardIn(card, dx, dy, delay);
      registry.set(key, { faceDown });
      continue;
    }

    if (prior.faceDown && !faceDown) {
      // Hole card just flipped — run a flip animation in place.
      animateHoleFlip(card);
    }

    registry.set(key, { faceDown });
  }

  // Drop registry entries whose DOM cards have disappeared (e.g. round over).
  const seenKeys = new Set(cards.map((c) => c.dataset.cardKey ?? ""));
  for (const key of Array.from(registry.keys())) {
    if (!seenKeys.has(key)) {
      registry.delete(key);
    }
  }
}

/** Force-clears the animation registry; used when the user leaves the table. */
export function resetBlackjackTableAnimations(): void {
  reset();
}
