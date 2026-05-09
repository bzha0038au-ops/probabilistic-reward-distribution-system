import type { FastifyReply } from "fastify";
import { API_ERROR_CODES } from "@reward/shared-types/api";
import { TiktokMarketDealIdSchema } from "@reward/shared-types/tiktok";
import { z, type ZodTypeAny } from "zod";

import type { AppInstance } from "./types";
import { requireTikTokPlayerGuard } from "../guards";
import { sendError, sendErrorForException, sendSuccess } from "../respond";
import { readHeaderValue, toObject } from "../utils";
import { parseSchema } from "../../shared/validation";
import {
  actOnTikTokBlackjack,
  applyTikTokBlackjackMoonsRisk,
  applyTikTokRunLoan,
  cashOutTikTokRun,
  closeTikTokRunDay,
  continueTikTokRun,
  createTikTokBlackjackSession,
  createTikTokRun,
  dealTikTokBlackjack,
  enterTikTokBlackjack,
  exitTikTokBlackjackHome,
  finalRevealTikTokRun,
  getTikTokBootstrap,
  getTikTokMarketDaily,
  getTikTokOffBooksBoard,
  leaveTikTokBlackjack,
  nextTikTokBlackjackRound,
  purchaseTikTokMarketDeal,
  purchaseTikTokScratchCard,
  refreshTikTokOffBooksBoard,
  revealTikTokRunOpening,
  revealTikTokScratchCard,
  scoreTikTokSpillJobRound,
  settleTikTokScratchCard,
  settleTikTokSlotSpin,
  silentLoginTikTok,
  startTikTokSlotSpin,
  runTikTokOffBooksJob,
} from "../../modules/tiktok/service";

const RunParamsSchema = z.object({
  runId: z.string().min(1).max(128),
});

const CardParamsSchema = z.object({
  cardId: z.string().min(1).max(128),
});

const SpinParamsSchema = z.object({
  spinId: z.string().min(1).max(128),
});

const SessionParamsSchema = z.object({
  sessionId: z.string().min(1).max(128),
});

const JobParamsSchema = z.object({
  jobId: z.string().min(1).max(128),
});

const DealParamsSchema = z.object({
  dealId: TiktokMarketDealIdSchema,
});

const parseOrReply = <TSchema extends ZodTypeAny>(
  reply: FastifyReply,
  schema: TSchema,
  payload: unknown,
) => {
  const parsed = parseSchema(schema, payload);
  if (!parsed.isValid) {
    sendError(
      reply,
      400,
      "Invalid request.",
      parsed.errors,
      API_ERROR_CODES.INVALID_REQUEST,
    );
    return null;
  }

  return parsed.data;
};

const resolveRequestHeader = (
  headers: Record<string, unknown>,
  key: string,
) => readHeaderValue(headers, key);

const resolveBearerToken = (headers: Record<string, unknown>) => {
  const authorization = resolveRequestHeader(headers, "authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return undefined;
  }

  return authorization.slice("Bearer ".length);
};

export async function registerTiktokRoutes(app: AppInstance) {
  app.post("/tiktok/auth/silent-login", async (request, reply) => {
    try {
      const bootstrap = await silentLoginTikTok({
        payload: toObject(request.body),
        origin: resolveRequestHeader(
          request.headers as Record<string, unknown>,
          "origin",
        ),
        ip: request.ip,
        userAgent: resolveRequestHeader(
          request.headers as Record<string, unknown>,
          "user-agent",
        ),
      });
      return sendSuccess(reply, bootstrap);
    } catch (error) {
      return sendErrorForException(
        reply,
        error,
        "Failed to complete TikTok silent login.",
      );
    }
  });

  app.register(async (protectedRoutes) => {
    protectedRoutes.addHook("preHandler", requireTikTokPlayerGuard);

    protectedRoutes.get("/tiktok/bootstrap", async (request, reply) => {
      try {
        const bootstrap = await getTikTokBootstrap({
          player: request.tiktokPlayer!,
          token: resolveBearerToken(request.headers as Record<string, unknown>),
        });
        return sendSuccess(reply, bootstrap);
      } catch (error) {
        return sendErrorForException(
          reply,
          error,
          "Failed to load TikTok bootstrap.",
        );
      }
    });

    protectedRoutes.post("/tiktok/runs", async (request, reply) => {
      try {
        const run = await createTikTokRun(
          request.tiktokPlayer!.playerId,
          toObject(request.body),
        );
        return sendSuccess(reply, run);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to create TikTok run.");
      }
    });

    protectedRoutes.post("/tiktok/runs/:runId/opening-reveal", async (request, reply) => {
      const params = parseOrReply(reply, RunParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const run = await revealTikTokRunOpening(
          request.tiktokPlayer!.playerId,
          params.runId,
        );
        return sendSuccess(reply, run);
      } catch (error) {
        return sendErrorForException(
          reply,
          error,
          "Failed to reveal TikTok run opening.",
        );
      }
    });

    protectedRoutes.post("/tiktok/runs/:runId/continue", async (request, reply) => {
      const params = parseOrReply(reply, RunParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const run = await continueTikTokRun(
          request.tiktokPlayer!.playerId,
          params.runId,
        );
        return sendSuccess(reply, run);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to continue TikTok run.");
      }
    });

    protectedRoutes.post("/tiktok/runs/:runId/final-reveal", async (request, reply) => {
      const params = parseOrReply(reply, RunParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const run = await finalRevealTikTokRun(
          request.tiktokPlayer!.playerId,
          params.runId,
          toObject(request.body),
        );
        return sendSuccess(reply, run);
      } catch (error) {
        return sendErrorForException(
          reply,
          error,
          "Failed to reveal TikTok run finale.",
        );
      }
    });

    protectedRoutes.post("/tiktok/runs/:runId/cash-out", async (request, reply) => {
      const params = parseOrReply(reply, RunParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const run = await cashOutTikTokRun(
          request.tiktokPlayer!.playerId,
          params.runId,
        );
        return sendSuccess(reply, run);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to cash out TikTok run.");
      }
    });

    protectedRoutes.post("/tiktok/runs/:runId/loan", async (request, reply) => {
      const params = parseOrReply(reply, RunParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const run = await applyTikTokRunLoan(
          request.tiktokPlayer!.playerId,
          params.runId,
          toObject(request.body),
        );
        return sendSuccess(reply, run);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to apply TikTok run loan.");
      }
    });

    protectedRoutes.post("/tiktok/runs/:runId/close-day", async (request, reply) => {
      const params = parseOrReply(reply, RunParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const story = await closeTikTokRunDay(
          request.tiktokPlayer!.playerId,
          params.runId,
          toObject(request.body),
        );
        return sendSuccess(reply, story);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to close TikTok story day.");
      }
    });

    protectedRoutes.get("/tiktok/market/daily", async (request, reply) => {
      try {
        const market = await getTikTokMarketDaily(request.tiktokPlayer!.playerId);
        return sendSuccess(reply, market);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to load TikTok market.");
      }
    });

    protectedRoutes.post("/tiktok/market/deals/:dealId/purchase", async (request, reply) => {
      const params = parseOrReply(reply, DealParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const market = await purchaseTikTokMarketDeal(
          request.tiktokPlayer!.playerId,
          params.dealId,
        );
        return sendSuccess(reply, market);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to purchase TikTok market deal.");
      }
    });

    protectedRoutes.post("/tiktok/scratch-cards", async (request, reply) => {
      try {
        const scratchCard = await purchaseTikTokScratchCard(
          request.tiktokPlayer!.playerId,
          toObject(request.body),
        );
        return sendSuccess(reply, scratchCard);
      } catch (error) {
        return sendErrorForException(
          reply,
          error,
          "Failed to purchase TikTok scratch card.",
        );
      }
    });

    protectedRoutes.post("/tiktok/scratch-cards/:cardId/reveal", async (request, reply) => {
      const params = parseOrReply(reply, CardParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const scratchCard = await revealTikTokScratchCard(
          request.tiktokPlayer!.playerId,
          params.cardId,
          toObject(request.body),
        );
        return sendSuccess(reply, scratchCard);
      } catch (error) {
        return sendErrorForException(
          reply,
          error,
          "Failed to reveal TikTok scratch card.",
        );
      }
    });

    protectedRoutes.post("/tiktok/scratch-cards/:cardId/settle", async (request, reply) => {
      const params = parseOrReply(reply, CardParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const scratchCard = await settleTikTokScratchCard({
          playerId: request.tiktokPlayer!.playerId,
          cardId: params.cardId,
          payload: toObject(request.body),
          idempotencyKey: resolveRequestHeader(
            request.headers as Record<string, unknown>,
            "x-idempotency-key",
          ),
        });
        return sendSuccess(reply, scratchCard);
      } catch (error) {
        return sendErrorForException(
          reply,
          error,
          "Failed to settle TikTok scratch card.",
        );
      }
    });

    protectedRoutes.post("/tiktok/slot/spins", async (request, reply) => {
      try {
        const slot = await startTikTokSlotSpin(
          request.tiktokPlayer!.playerId,
          toObject(request.body),
        );
        return sendSuccess(reply, slot);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to start TikTok slot spin.");
      }
    });

    protectedRoutes.post("/tiktok/slot/spins/:spinId/settle", async (request, reply) => {
      const params = parseOrReply(reply, SpinParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const slot = await settleTikTokSlotSpin({
          playerId: request.tiktokPlayer!.playerId,
          spinId: params.spinId,
          idempotencyKey: resolveRequestHeader(
            request.headers as Record<string, unknown>,
            "x-idempotency-key",
          ),
        });
        return sendSuccess(reply, slot);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to settle TikTok slot spin.");
      }
    });

    protectedRoutes.get("/tiktok/off-books", async (request, reply) => {
      try {
        const offBooks = await getTikTokOffBooksBoard(request.tiktokPlayer!.playerId);
        return sendSuccess(reply, offBooks);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to load off-books board.");
      }
    });

    protectedRoutes.post("/tiktok/off-books/refresh", async (request, reply) => {
      try {
        const offBooks = await refreshTikTokOffBooksBoard(request.tiktokPlayer!.playerId);
        return sendSuccess(reply, offBooks);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to refresh off-books board.");
      }
    });

    protectedRoutes.post("/tiktok/off-books/jobs/:jobId/run", async (request, reply) => {
      const params = parseOrReply(reply, JobParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const offBooks = await runTikTokOffBooksJob(
          request.tiktokPlayer!.playerId,
          params.jobId,
          toObject(request.body),
        );
        return sendSuccess(reply, offBooks);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to run off-books job.");
      }
    });

    protectedRoutes.post("/tiktok/spill/rounds", async (request, reply) => {
      try {
        const spill = await scoreTikTokSpillJobRound({
          playerId: request.tiktokPlayer!.playerId,
          payload: toObject(request.body),
          idempotencyKey: resolveRequestHeader(
            request.headers as Record<string, unknown>,
            "x-idempotency-key",
          ),
        });
        return sendSuccess(reply, spill);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to score spill-job round.");
      }
    });

    protectedRoutes.post("/tiktok/blackjack/enter", async (request, reply) => {
      try {
        const lobby = await enterTikTokBlackjack(
          request.tiktokPlayer!.playerId,
          toObject(request.body),
        );
        return sendSuccess(reply, lobby);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to enter TikTok blackjack.");
      }
    });

    protectedRoutes.post("/tiktok/blackjack/sessions", async (request, reply) => {
      try {
        const session = await createTikTokBlackjackSession(
          request.tiktokPlayer!.playerId,
          toObject(request.body),
        );
        return sendSuccess(reply, session);
      } catch (error) {
        return sendErrorForException(
          reply,
          error,
          "Failed to create TikTok blackjack session.",
        );
      }
    });

    protectedRoutes.post("/tiktok/blackjack/sessions/:sessionId/deal", async (request, reply) => {
      const params = parseOrReply(reply, SessionParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const session = await dealTikTokBlackjack(
          request.tiktokPlayer!.playerId,
          params.sessionId,
          toObject(request.body),
        );
        return sendSuccess(reply, session);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to deal TikTok blackjack hand.");
      }
    });

    protectedRoutes.post("/tiktok/blackjack/sessions/:sessionId/actions", async (request, reply) => {
      const params = parseOrReply(reply, SessionParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const session = await actOnTikTokBlackjack(
          request.tiktokPlayer!.playerId,
          params.sessionId,
          toObject(request.body),
        );
        return sendSuccess(reply, session);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to apply TikTok blackjack action.");
      }
    });

    protectedRoutes.post("/tiktok/blackjack/sessions/:sessionId/moons-risk", async (request, reply) => {
      const params = parseOrReply(reply, SessionParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const session = await applyTikTokBlackjackMoonsRisk(
          request.tiktokPlayer!.playerId,
          params.sessionId,
        );
        return sendSuccess(reply, session);
      } catch (error) {
        return sendErrorForException(
          reply,
          error,
          "Failed to apply TikTok blackjack moon risk.",
        );
      }
    });

    protectedRoutes.post("/tiktok/blackjack/sessions/:sessionId/next-round", async (request, reply) => {
      const params = parseOrReply(reply, SessionParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const session = await nextTikTokBlackjackRound(
          request.tiktokPlayer!.playerId,
          params.sessionId,
        );
        return sendSuccess(reply, session);
      } catch (error) {
        return sendErrorForException(
          reply,
          error,
          "Failed to advance TikTok blackjack round.",
        );
      }
    });

    protectedRoutes.post("/tiktok/blackjack/sessions/:sessionId/leave", async (request, reply) => {
      const params = parseOrReply(reply, SessionParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const run = await leaveTikTokBlackjack(
          request.tiktokPlayer!.playerId,
          params.sessionId,
        );
        return sendSuccess(reply, run);
      } catch (error) {
        return sendErrorForException(reply, error, "Failed to leave TikTok blackjack.");
      }
    });

    protectedRoutes.post("/tiktok/blackjack/sessions/:sessionId/exit-home", async (request, reply) => {
      const params = parseOrReply(reply, SessionParamsSchema, toObject(request.params));
      if (!params) {
        return;
      }

      try {
        const story = await exitTikTokBlackjackHome(
          request.tiktokPlayer!.playerId,
          params.sessionId,
        );
        return sendSuccess(reply, story);
      } catch (error) {
        return sendErrorForException(
          reply,
          error,
          "Failed to exit TikTok blackjack back home.",
        );
      }
    });
  });
}
