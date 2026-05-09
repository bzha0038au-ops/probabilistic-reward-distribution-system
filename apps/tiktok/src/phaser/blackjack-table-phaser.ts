/**
 * Card rendering for `#/play/blackjack/table` migrated off Phaser onto plain
 * DOM elements (see `views/blackjack-card.ts`). The exported helpers here
 * stay so callers — particularly the render controller's destroy/sync pair —
 * keep their stable contract; both are now no-ops.
 *
 * Other blackjack surfaces (e.g. the lounge ambience) still rely on Phaser
 * but they live in their own files. Re-enabling a Phaser layer behind the
 * seated felt would mean reintroducing a scene here.
 */
import type { AppState } from "../app-types";

export function destroyBlackjackTablePhaser(): void {
  // No Phaser game instances are mounted for the seated felt anymore.
}

export function syncBlackjackTablePhaser(_appRoot: HTMLElement, _state: AppState): void {
  // Cards are rendered as DOM elements; no Phaser sync needed.
}
