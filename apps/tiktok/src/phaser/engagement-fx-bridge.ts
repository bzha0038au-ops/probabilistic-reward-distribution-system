export type EngagementFxPayload = { kind: "jackpot" };

export function requestEngagementFx(payload: EngagementFxPayload): void {
  if (payload.kind === "jackpot") {
    void import("./gatcha-reels-phaser").then((m) => {
      m.triggerJackpotEngagementPresentation();
    });
  }
}
