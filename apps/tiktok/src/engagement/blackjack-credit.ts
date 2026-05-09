import type { PlayState } from "../app-types";
import { scaleBlackjackWinCredit } from "./high-stakes-blackjack";

/** Credit player rail for a winning outcome (natural or regular); uses `blackjackPayoutMultiplier`. */
export function creditPlayerBlackjackWin(play: PlayState, chips: number): void {
  const m =
    typeof play.blackjackPayoutMultiplier === "number" && play.blackjackPayoutMultiplier > 0
      ? play.blackjackPayoutMultiplier
      : 1;
  play.blackjackRailChips += scaleBlackjackWinCredit(chips, m);
}
