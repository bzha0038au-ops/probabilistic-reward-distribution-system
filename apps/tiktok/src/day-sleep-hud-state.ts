import type { PlayState } from "./app-types";

export type DaySleepActionKind = "close-run-day" | "blackjack-exit-home";

export function getDaySleepActionKind(
  play: Pick<PlayState, "stage" | "runId" | "blackjackSessionId">,
): DaySleepActionKind | null {
  if ((play.stage === "bust" || play.stage === "walk-away") && play.runId?.trim()) {
    return "close-run-day";
  }

  if (play.stage === "blackjack" && play.blackjackSessionId?.trim()) {
    return "blackjack-exit-home";
  }

  return null;
}
