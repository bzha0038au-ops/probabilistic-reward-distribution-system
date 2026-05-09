import type { MessageKey } from "../i18n/catalog";
import { tr } from "../i18n/catalog";
import type { SpillJobRoundMetrics } from "../app-types";
import { applySpillJobRoundResponse } from "../tiktok-backend-sync";
import type { PlayActionContext } from "./play-actions";

function actionErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

function nextIdempotencyKey(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}:${crypto.randomUUID()}`;
  }
  return `${prefix}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;
}

function beatKeyForResult(result: "perfect" | "good" | "bad"): MessageKey {
  if (result === "perfect") {
    return "spillJobBeatPerfect";
  }
  if (result === "good") {
    return "spillJobBeatGood";
  }
  return "spillJobBeatBad";
}

async function settleWithStoredRound(
  context: PlayActionContext,
  metrics: SpillJobRoundMetrics,
): Promise<void> {
  const { play } = context.state;
  if (play.stage !== "spill-job") {
    return;
  }
  if (play.spillJobSettlementPending) {
    return;
  }

  const settleAttemptId =
    play.spillJobSettleAttemptId ?? nextIdempotencyKey("spill-settle");
  play.spillJobSettlementPending = true;
  play.spillJobSettleAttemptId = settleAttemptId;
  play.spillJobPendingMetrics = { ...metrics };
  context.persistProgress();
  context.render();

  try {
    const response = await context.backend.scoreSpillJobRound(
      {
        metrics,
      },
      settleAttemptId,
    );
    applySpillJobRoundResponse(context.state, response);
    context.state.live.dashboardMessage = "Payout settled.";
    context.recordBeat(tr(context.state.locale, beatKeyForResult(response.result)));
    context.persistProgress();
    context.render();
  } catch (error) {
    if (
      context.state.play.stage === "spill-job" &&
      context.state.play.spillJobSettleAttemptId === settleAttemptId
    ) {
      context.state.play.spillJobSettlementPending = false;
      context.state.play.spillJobPendingMetrics = { ...metrics };
    }
    const message = actionErrorMessage(error, "Failed to settle the spill-job round.");
    context.state.live.dashboardMessage = message;
    context.state.runtimeMessage = message;
    context.recordBeat(message);
    context.persistProgress();
    context.render();
  }
}

export async function settleSpillJobRound(
  context: PlayActionContext,
  metrics: SpillJobRoundMetrics,
): Promise<void> {
  await settleWithStoredRound(context, metrics);
}

export async function retrySpillJobSettlement(
  context: PlayActionContext,
): Promise<void> {
  const { play } = context.state;
  if (play.stage !== "spill-job" || !play.spillJobPendingMetrics) {
    return;
  }

  await settleWithStoredRound(context, play.spillJobPendingMetrics);
}
