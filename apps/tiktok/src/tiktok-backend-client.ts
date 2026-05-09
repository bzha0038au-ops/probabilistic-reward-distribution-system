import {
  TiktokBlackjackActionRequestSchema,
  TiktokBlackjackLobbyResponseSchema,
  TiktokBlackjackCreateSessionRequestSchema,
  TiktokBlackjackDealRequestSchema,
  TiktokBlackjackEnterRequestSchema,
  TiktokBlackjackSessionSnapshotSchema,
  TiktokCreateRunRequestSchema,
  TiktokFinalRevealRequestSchema,
  TiktokHomeBootstrapSchema,
  TiktokMarketPurchaseResponseSchema,
  TiktokMarketSnapshotSchema,
  TiktokOffBooksRunRequestSchema,
  TiktokOffBooksRunResponseSchema,
  TiktokOffBooksSnapshotSchema,
  TiktokRunCloseDayRequestSchema,
  TiktokRunLoanRequestSchema,
  TiktokRunSnapshotSchema,
  TiktokScratchCardPurchaseRequestSchema,
  TiktokScratchCardPurchaseResponseSchema,
  TiktokScratchCardRevealRequestSchema,
  TiktokScratchCardRevealResponseSchema,
  TiktokScratchCardSettleRequestSchema,
  TiktokScratchCardSettleResponseSchema,
  TiktokSilentLoginRequestSchema,
  TiktokSlotSpinSettleResponseSchema,
  TiktokSlotSpinStartRequestSchema,
  TiktokSlotSpinStartResponseSchema,
  TiktokSpillJobRoundRequestSchema,
  TiktokSpillJobRoundResponseSchema,
  type TiktokBlackjackActionRequest,
  type TiktokBlackjackLobbyResponse,
  type TiktokBlackjackSessionSnapshot,
  type TiktokHomeBootstrap,
  type TiktokMarketPurchaseResponse,
  type TiktokMarketSnapshot,
  type TiktokOffBooksRunResponse,
  type TiktokOffBooksSnapshot,
  type TiktokRunSnapshot,
  type TiktokScratchCardPurchaseResponse,
  type TiktokScratchCardRevealResponse,
  type TiktokScratchCardSettleResponse,
  type TiktokSlotSpinSettleResponse,
  type TiktokSlotSpinStartResponse,
  type TiktokSpillJobRoundResponse,
} from "@reward/shared-types/tiktok";
import type { z } from "zod";

type ApiFailure = {
  ok?: false;
  error?: {
    message?: string;
  };
};

type RequestSchema<T> = z.ZodType<T>;

export interface TikTokBackendClient {
  silentLogin: (payload: {
    code: string;
    locale?: "en" | "zh";
  }) => Promise<TiktokHomeBootstrap>;
  getBootstrap: () => Promise<TiktokHomeBootstrap>;
  createRun: () => Promise<TiktokRunSnapshot>;
  revealRunOpening: (runId: string) => Promise<TiktokRunSnapshot>;
  continueRun: (runId: string) => Promise<TiktokRunSnapshot>;
  finalRevealRun: (runId: string) => Promise<TiktokRunSnapshot>;
  cashOutRun: (runId: string) => Promise<TiktokRunSnapshot>;
  applyRunLoan: (runId: string, amount: number) => Promise<TiktokRunSnapshot>;
  closeRunDay: (
    runId: string,
    sourceStage: "bust" | "walk-away" | "blackjack-exit",
  ) => Promise<TiktokHomeBootstrap>;
  getMarketDaily: () => Promise<TiktokMarketSnapshot>;
  purchaseMarketDeal: (dealId: string) => Promise<TiktokMarketPurchaseResponse>;
  purchaseScratchCard: (
    sku: "cheap" | "normal" | "risky",
  ) => Promise<TiktokScratchCardPurchaseResponse>;
  revealScratchCard: (
    cardId: string,
    scratchRatio?: number,
  ) => Promise<TiktokScratchCardRevealResponse>;
  settleScratchCard: (
    cardId: string,
    settleAttemptId: string,
  ) => Promise<TiktokScratchCardSettleResponse>;
  startSlotSpin: (bet: number) => Promise<TiktokSlotSpinStartResponse>;
  settleSlotSpin: (
    spinId: string,
    idempotencyKey: string,
  ) => Promise<TiktokSlotSpinSettleResponse>;
  getOffBooks: () => Promise<TiktokOffBooksSnapshot>;
  refreshOffBooks: () => Promise<TiktokOffBooksSnapshot>;
  runOffBooksJob: (
    jobId: string,
    toolId: "fixer" | "lookout" | "plates" | null,
  ) => Promise<TiktokOffBooksRunResponse>;
  scoreSpillJobRound: (payload: {
    metrics: {
      overflow: boolean;
      fillRatio: number;
      accuracyRatio: number;
      durationMs: number;
      rawTelemetry?: unknown;
    };
  }, idempotencyKey: string) => Promise<TiktokSpillJobRoundResponse>;
  enterBlackjack: (
    source: "landing" | "scratch-win" | "walk-away",
  ) => Promise<TiktokBlackjackLobbyResponse>;
  createBlackjackSession: (
    tableId: "alley" | "middeck" | "penthouse",
    buyIn: number,
  ) => Promise<TiktokBlackjackSessionSnapshot>;
  dealBlackjack: (
    sessionId: string,
    bet: number,
  ) => Promise<TiktokBlackjackSessionSnapshot>;
  actOnBlackjack: (
    sessionId: string,
    action: TiktokBlackjackActionRequest["action"],
  ) => Promise<TiktokBlackjackSessionSnapshot>;
  applyBlackjackMoonsRisk: (sessionId: string) => Promise<TiktokBlackjackSessionSnapshot>;
  nextBlackjackRound: (sessionId: string) => Promise<TiktokBlackjackSessionSnapshot>;
  leaveBlackjack: (sessionId: string) => Promise<TiktokRunSnapshot>;
  exitBlackjackHome: (sessionId: string) => Promise<TiktokHomeBootstrap>;
}

export function createTikTokBackendClient(options: {
  baseUrl: string;
  clientKey: string;
  getToken?: () => string | null;
}): TikTokBackendClient {
  const baseUrl = normalizeBaseUrl(options.baseUrl);

  const request = async <T>(params: {
    path: string;
    init: RequestInit;
    responseSchema: RequestSchema<T>;
    auth?: boolean;
  }): Promise<T> => {
    const headers = new Headers(params.init.headers ?? undefined);
    if (params.auth) {
      const token = options.getToken?.()?.trim();
      if (!token) {
        throw new Error("TikTok backend session is missing.");
      }
      headers.set("authorization", `Bearer ${token}`);
    }

    const response = await fetch(`${baseUrl}${params.path}`, {
      ...params.init,
      headers,
    });
    const json = (await response.json().catch(() => null)) as
      | { ok?: true; data?: unknown }
      | ApiFailure
      | null;
    const failure =
      json && (!("ok" in json) || json.ok !== true) ? (json as ApiFailure) : null;

    if (!response.ok || !json?.ok) {
      throw new Error(
        failure?.error?.message ??
          `TikTok backend request failed (${response.status}).`,
      );
    }

    return params.responseSchema.parse(json.data);
  };

  const authedPost = <T>(params: {
    path: string;
    body?: unknown;
    responseSchema: RequestSchema<T>;
    idempotencyKey?: string;
  }) => {
    const headers = new Headers();
    if (params.body !== undefined) {
      headers.set("content-type", "application/json");
    }
    if (params.idempotencyKey) {
      headers.set("x-idempotency-key", params.idempotencyKey);
    }
    return request({
      path: params.path,
      init: {
        method: "POST",
        headers,
        body: params.body !== undefined ? JSON.stringify(params.body) : undefined,
      },
      responseSchema: params.responseSchema,
      auth: true,
    });
  };

  return {
    silentLogin: async (payload) => {
      const body = TiktokSilentLoginRequestSchema.parse({
        code: payload.code,
        clientKey: options.clientKey,
        locale: payload.locale,
      });

      return request({
        path: "/tiktok/auth/silent-login",
        init: {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify(body),
        },
        responseSchema: TiktokHomeBootstrapSchema,
      });
    },
    getBootstrap: () =>
      request({
        path: "/tiktok/bootstrap",
        init: { method: "GET" },
        responseSchema: TiktokHomeBootstrapSchema,
        auth: true,
      }),
    createRun: () =>
      authedPost({
        path: "/tiktok/runs",
        body: TiktokCreateRunRequestSchema.parse({ entry: "scratch" }),
        responseSchema: TiktokRunSnapshotSchema,
      }),
    revealRunOpening: (runId) =>
      authedPost({
        path: `/tiktok/runs/${encodeURIComponent(runId)}/opening-reveal`,
        responseSchema: TiktokRunSnapshotSchema,
      }),
    continueRun: (runId) =>
      authedPost({
        path: `/tiktok/runs/${encodeURIComponent(runId)}/continue`,
        responseSchema: TiktokRunSnapshotSchema,
      }),
    finalRevealRun: (runId) =>
      authedPost({
        path: `/tiktok/runs/${encodeURIComponent(runId)}/final-reveal`,
        body: TiktokFinalRevealRequestSchema.parse({ slotId: 2 }),
        responseSchema: TiktokRunSnapshotSchema,
      }),
    cashOutRun: (runId) =>
      authedPost({
        path: `/tiktok/runs/${encodeURIComponent(runId)}/cash-out`,
        responseSchema: TiktokRunSnapshotSchema,
      }),
    applyRunLoan: (runId, amount) =>
      authedPost({
        path: `/tiktok/runs/${encodeURIComponent(runId)}/loan`,
        body: TiktokRunLoanRequestSchema.parse({ amount }),
        responseSchema: TiktokRunSnapshotSchema,
      }),
    closeRunDay: (runId, sourceStage) =>
      authedPost({
        path: `/tiktok/runs/${encodeURIComponent(runId)}/close-day`,
        body: TiktokRunCloseDayRequestSchema.parse({ sourceStage }),
        responseSchema: TiktokHomeBootstrapSchema,
      }),
    getMarketDaily: () =>
      request({
        path: "/tiktok/market/daily",
        init: { method: "GET" },
        responseSchema: TiktokMarketSnapshotSchema,
        auth: true,
      }),
    purchaseMarketDeal: (dealId) =>
      authedPost({
        path: `/tiktok/market/deals/${encodeURIComponent(dealId)}/purchase`,
        responseSchema: TiktokMarketPurchaseResponseSchema,
      }),
    purchaseScratchCard: (sku) =>
      authedPost({
        path: "/tiktok/scratch-cards",
        body: TiktokScratchCardPurchaseRequestSchema.parse({ sku }),
        responseSchema: TiktokScratchCardPurchaseResponseSchema,
      }),
    revealScratchCard: (cardId, scratchRatio) =>
      authedPost({
        path: `/tiktok/scratch-cards/${encodeURIComponent(cardId)}/reveal`,
        body: TiktokScratchCardRevealRequestSchema.parse({ scratchRatio }),
        responseSchema: TiktokScratchCardRevealResponseSchema,
      }),
    settleScratchCard: (cardId, settleAttemptId) =>
      authedPost({
        path: `/tiktok/scratch-cards/${encodeURIComponent(cardId)}/settle`,
        body: TiktokScratchCardSettleRequestSchema.parse({ settleAttemptId }),
        responseSchema: TiktokScratchCardSettleResponseSchema,
        idempotencyKey: settleAttemptId,
      }),
    startSlotSpin: (bet) =>
      authedPost({
        path: "/tiktok/slot/spins",
        body: TiktokSlotSpinStartRequestSchema.parse({ bet }),
        responseSchema: TiktokSlotSpinStartResponseSchema,
      }),
    settleSlotSpin: (spinId, idempotencyKey) =>
      authedPost({
        path: `/tiktok/slot/spins/${encodeURIComponent(spinId)}/settle`,
        responseSchema: TiktokSlotSpinSettleResponseSchema,
        idempotencyKey,
      }),
    getOffBooks: () =>
      request({
        path: "/tiktok/off-books",
        init: { method: "GET" },
        responseSchema: TiktokOffBooksSnapshotSchema,
        auth: true,
      }),
    refreshOffBooks: () =>
      authedPost({
        path: "/tiktok/off-books/refresh",
        responseSchema: TiktokOffBooksSnapshotSchema,
      }),
    runOffBooksJob: (jobId, toolId) =>
      authedPost({
        path: `/tiktok/off-books/jobs/${encodeURIComponent(jobId)}/run`,
        body: TiktokOffBooksRunRequestSchema.parse({ toolId }),
        responseSchema: TiktokOffBooksRunResponseSchema,
      }),
    scoreSpillJobRound: (payload, idempotencyKey) =>
      authedPost({
        path: "/tiktok/spill/rounds",
        body: TiktokSpillJobRoundRequestSchema.parse(payload),
        responseSchema: TiktokSpillJobRoundResponseSchema,
        idempotencyKey,
      }),
    enterBlackjack: (source) =>
      authedPost({
        path: "/tiktok/blackjack/enter",
        body: TiktokBlackjackEnterRequestSchema.parse({ source }),
        responseSchema: TiktokBlackjackLobbyResponseSchema,
      }),
    createBlackjackSession: (tableId, buyIn) =>
      authedPost({
        path: "/tiktok/blackjack/sessions",
        body: TiktokBlackjackCreateSessionRequestSchema.parse({ tableId, buyIn }),
        responseSchema: TiktokBlackjackSessionSnapshotSchema,
      }),
    dealBlackjack: (sessionId, bet) =>
      authedPost({
        path: `/tiktok/blackjack/sessions/${encodeURIComponent(sessionId)}/deal`,
        body: TiktokBlackjackDealRequestSchema.parse({ bet }),
        responseSchema: TiktokBlackjackSessionSnapshotSchema,
      }),
    actOnBlackjack: (sessionId, action) =>
      authedPost({
        path: `/tiktok/blackjack/sessions/${encodeURIComponent(sessionId)}/actions`,
        body: TiktokBlackjackActionRequestSchema.parse({ action }),
        responseSchema: TiktokBlackjackSessionSnapshotSchema,
      }),
    applyBlackjackMoonsRisk: (sessionId) =>
      authedPost({
        path: `/tiktok/blackjack/sessions/${encodeURIComponent(sessionId)}/moons-risk`,
        responseSchema: TiktokBlackjackSessionSnapshotSchema,
      }),
    nextBlackjackRound: (sessionId) =>
      authedPost({
        path: `/tiktok/blackjack/sessions/${encodeURIComponent(sessionId)}/next-round`,
        responseSchema: TiktokBlackjackSessionSnapshotSchema,
      }),
    leaveBlackjack: (sessionId) =>
      authedPost({
        path: `/tiktok/blackjack/sessions/${encodeURIComponent(sessionId)}/leave`,
        responseSchema: TiktokRunSnapshotSchema,
      }),
    exitBlackjackHome: (sessionId) =>
      authedPost({
        path: `/tiktok/blackjack/sessions/${encodeURIComponent(sessionId)}/exit-home`,
        responseSchema: TiktokHomeBootstrapSchema,
      }),
  };
}

function normalizeBaseUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return window.location.origin;
  }

  return trimmed.endsWith("/") ? trimmed.slice(0, -1) : trimmed;
}
