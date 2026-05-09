import { createHash, randomUUID } from "node:crypto";

import { SignJWT, jwtVerify } from "jose";
import { and, eq, gt } from "@reward/database/orm";

import { db } from "../db";
import { tiktokSessions } from "@reward/database";
import { getConfig } from "./config";
import { internalInvariantError } from "./errors";

export const TIKTOK_SESSION_TTL_SECONDS =
  Number(process.env.TIKTOK_SESSION_TTL ?? "") || 60 * 60 * 8;

const SESSION_TOUCH_WINDOW_MS = 5 * 60 * 1000;

export type TiktokSessionPayload = {
  playerId: number;
  openId: string;
  sessionId: string;
};

const readTiktokJwtSecret = (kind: "current" | "previous") => {
  const config = getConfig();
  const secret =
    kind === "current" ? config.tiktokJwtSecret : config.tiktokJwtSecretPrevious;
  return secret.trim();
};

const getRequiredTiktokJwtSecret = () => {
  const secret = readTiktokJwtSecret("current");
  if (!secret) {
    throw internalInvariantError("TIKTOK_JWT_SECRET is not set.");
  }
  return secret;
};

const getTiktokSessionSecret = () =>
  new TextEncoder().encode(getRequiredTiktokJwtSecret());

const getTiktokVerificationSecrets = () => {
  const current = getRequiredTiktokJwtSecret();
  const previous = readTiktokJwtSecret("previous");
  const secrets = [current];

  if (previous && previous !== current) {
    secrets.push(previous);
  }

  return secrets.map((secret) => new TextEncoder().encode(secret));
};

export const getTiktokTokenEncryptionKey = () => {
  const config = getConfig();
  const dedicatedSecret = config.tiktokTokenEncryptionSecret.trim();
  const fallbackSecret = config.tiktokJwtSecret.trim();
  const rawSecret = dedicatedSecret || fallbackSecret;

  if (!rawSecret) {
    throw internalInvariantError(
      "TIKTOK_TOKEN_ENCRYPTION_SECRET or TIKTOK_JWT_SECRET must be set.",
    );
  }

  if (process.env.NODE_ENV === "production" && !dedicatedSecret) {
    throw internalInvariantError(
      "TIKTOK_TOKEN_ENCRYPTION_SECRET must be set in production.",
    );
  }

  return createHash("sha256").update(rawSecret, "utf8").digest();
};

export async function verifyTiktokSessionJwt(token: string) {
  let lastError: unknown;

  for (const secret of getTiktokVerificationSecrets()) {
    try {
      return await jwtVerify(token, secret);
    } catch (error) {
      lastError = error;
    }
  }

  throw (
    lastError ?? internalInvariantError("Unable to verify TikTok session JWT.")
  );
}

export async function createTiktokSessionToken(
  payload: Omit<TiktokSessionPayload, "sessionId">,
  options: {
    ip?: string | null;
    userAgent?: string | null;
    ttlSeconds?: number;
  } = {},
) {
  const ttlSeconds = options.ttlSeconds ?? TIKTOK_SESSION_TTL_SECONDS;
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + ttlSeconds;
  const sessionId = randomUUID();

  await db.insert(tiktokSessions).values({
    playerId: payload.playerId,
    jti: sessionId,
    status: "active",
    ip: options.ip ?? null,
    userAgent: options.userAgent ?? null,
    expiresAt: new Date(expiresAt * 1000),
    lastSeenAt: new Date(),
    updatedAt: new Date(),
  });

  const token = await new SignJWT({
    playerId: payload.playerId,
    openId: payload.openId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(payload.playerId))
    .setJti(sessionId)
    .setIssuedAt(now)
    .setExpirationTime(expiresAt)
    .sign(getTiktokSessionSecret());

  return { token, expiresAt, sessionId };
}

const validateTiktokSession = async (payload: {
  sessionId: string;
  playerId: number;
}) => {
  const [session] = await db
    .select()
    .from(tiktokSessions)
    .where(
      and(
        eq(tiktokSessions.jti, payload.sessionId),
        eq(tiktokSessions.playerId, payload.playerId),
      ),
    )
    .limit(1);

  if (!session || session.status !== "active") {
    return null;
  }

  const now = new Date();
  if (session.expiresAt <= now) {
    await db
      .update(tiktokSessions)
      .set({
        status: "expired",
        updatedAt: now,
      })
      .where(eq(tiktokSessions.id, session.id));
    return null;
  }

  if (
    !session.lastSeenAt ||
    now.getTime() - session.lastSeenAt.getTime() >= SESSION_TOUCH_WINDOW_MS
  ) {
    await db
      .update(tiktokSessions)
      .set({
        lastSeenAt: now,
        updatedAt: now,
      })
      .where(eq(tiktokSessions.id, session.id));
  }

  return session;
};

export async function verifyTiktokSessionToken(token?: string | null) {
  if (!token) {
    return null;
  }

  try {
    const { payload } = await verifyTiktokSessionJwt(token);
    const playerId = Number(payload.playerId ?? payload.sub ?? 0);
    const sessionId = typeof payload.jti === "string" ? payload.jti : "";
    const openId = typeof payload.openId === "string" ? payload.openId : "";
    if (!playerId || !sessionId || !openId) {
      return null;
    }

    const session = await validateTiktokSession({ sessionId, playerId });
    if (!session) {
      return null;
    }

    return {
      playerId,
      openId,
      sessionId: session.jti,
    } satisfies TiktokSessionPayload;
  } catch {
    return null;
  }
}

export async function revokeTiktokSession(payload: {
  sessionId: string;
  playerId: number;
  reason: string;
}) {
  const now = new Date();
  const [session] = await db
    .update(tiktokSessions)
    .set({
      status: "revoked",
      revokedAt: now,
      revokedReason: payload.reason,
      updatedAt: now,
    })
    .where(
      and(
        eq(tiktokSessions.jti, payload.sessionId),
        eq(tiktokSessions.playerId, payload.playerId),
        eq(tiktokSessions.status, "active"),
        gt(tiktokSessions.expiresAt, now),
      ),
    )
    .returning();

  return session ?? null;
}
