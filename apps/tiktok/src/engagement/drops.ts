import type { EngagementDrop, EngagementGame } from "./types";

export function dropForGame(game: EngagementGame): EngagementDrop | undefined {
  switch (game) {
    case "scratch":
      return { kind: "free_slot_spin", quantity: 1 };
    case "slot":
      return { kind: "blackjack_double_token", quantity: 1 };
    case "blackjack":
      return { kind: "high_multiplier_ticket", quantity: 1 };
  }
}
