import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

import { getConfig } from "../../shared/config";
import {
  badRequestError,
  internalInvariantError,
  serviceUnavailableError,
  unprocessableEntityError,
} from "../../shared/errors";
import { getTiktokTokenEncryptionKey } from "../../shared/tiktok-session";

const DEFAULT_TIKTOK_OAUTH_TOKEN_URL = "https://open.tiktokapis.com/v2/oauth/token/";
const DEFAULT_TIKTOK_USER_INFO_URL = "https://open.tiktokapis.com/v2/user/info/";

type TikTokTokenBundle = {
  accessToken: string;
  refreshToken: string;
  openId: string;
  scope: string;
  tokenType: string;
  accessTokenExpiresAt: Date;
  refreshTokenExpiresAt: Date;
};

type TikTokUserProfile = {
  displayName: string | null;
  avatarUrl: string | null;
};

const ensureTikTokOAuthConfig = () => {
  const config = getConfig();
  if (!config.tiktokClientKey.trim() || !config.tiktokClientSecret.trim()) {
    throw serviceUnavailableError(
      "TikTok Mini OAuth is not configured on the backend.",
    );
  }

  return config;
};

const resolveTikTokOAuthTokenUrl = () =>
  ensureTikTokOAuthConfig().tiktokOauthTokenUrl.trim() || DEFAULT_TIKTOK_OAUTH_TOKEN_URL;

const resolveTikTokUserInfoUrl = () =>
  ensureTikTokOAuthConfig().tiktokUserInfoUrl.trim() || DEFAULT_TIKTOK_USER_INFO_URL;

const readResponseBody = async (response: Response) => {
  const text = await response.text();
  if (!text.trim()) {
    return {};
  }

  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { raw: text };
  }
};

const unwrapTikTokTokenPayload = (payload: Record<string, unknown>) => {
  const nestedData =
    typeof payload.data === "object" && payload.data !== null
      ? (payload.data as Record<string, unknown>)
      : null;
  return nestedData ?? payload;
};

const toExpiryDate = (secondsFromNow: unknown, label: string) => {
  const seconds = Number(secondsFromNow);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw unprocessableEntityError(`TikTok ${label} expiry is invalid.`);
  }
  return new Date(Date.now() + seconds * 1000);
};

const parseTikTokTokenBundle = (payload: Record<string, unknown>) => {
  const data = unwrapTikTokTokenPayload(payload);
  const accessToken = String(data.access_token ?? "").trim();
  const refreshToken = String(data.refresh_token ?? "").trim();
  const openId = String(data.open_id ?? "").trim();
  const scope = String(data.scope ?? "").trim();
  const tokenType = String(data.token_type ?? "Bearer").trim() || "Bearer";

  if (!accessToken || !refreshToken || !openId) {
    throw unprocessableEntityError("TikTok OAuth token exchange returned incomplete data.");
  }

  return {
    accessToken,
    refreshToken,
    openId,
    scope,
    tokenType,
    accessTokenExpiresAt: toExpiryDate(data.expires_in, "access_token"),
    refreshTokenExpiresAt: toExpiryDate(
      data.refresh_expires_in,
      "refresh_token",
    ),
  } satisfies TikTokTokenBundle;
};

const assertOkTikTokResponse = (
  response: Response,
  payload: Record<string, unknown>,
  fallbackMessage: string,
) => {
  if (response.ok) {
    return;
  }

  const message =
    typeof payload.message === "string" && payload.message.trim()
      ? payload.message
      : typeof payload.error === "string" && payload.error.trim()
        ? payload.error
        : fallbackMessage;

  if (response.status >= 500) {
    throw serviceUnavailableError(message);
  }

  if (response.status === 400 || response.status === 401) {
    throw badRequestError(message);
  }

  throw unprocessableEntityError(message);
};

const buildFormPayload = (body: Record<string, string>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(body)) {
    params.set(key, value);
  }
  return params;
};

const encryptSecret = (secret: string) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getTiktokTokenEncryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(secret, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    "v1",
    iv.toString("base64url"),
    authTag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
};

const decryptSecret = (ciphertext: string) => {
  const [version, ivEncoded, tagEncoded, payloadEncoded] =
    ciphertext.split(".");
  if (version !== "v1" || !ivEncoded || !tagEncoded || !payloadEncoded) {
    throw internalInvariantError("Invalid TikTok OAuth token payload.");
  }

  const decipher = createDecipheriv(
    "aes-256-gcm",
    getTiktokTokenEncryptionKey(),
    Buffer.from(ivEncoded, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagEncoded, "base64url"));

  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(payloadEncoded, "base64url")),
    decipher.final(),
  ]);
  return plaintext.toString("utf8");
};

export const encryptTikTokOAuthToken = encryptSecret;
export const decryptTikTokOAuthToken = decryptSecret;

export async function exchangeTikTokCodeForTokens(code: string) {
  const config = ensureTikTokOAuthConfig();
  const response = await fetch(resolveTikTokOAuthTokenUrl(), {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "cache-control": "no-cache",
    },
    body: buildFormPayload({
      client_key: config.tiktokClientKey.trim(),
      client_secret: config.tiktokClientSecret.trim(),
      code,
      grant_type: "authorization_code",
    }),
  });

  const payload = await readResponseBody(response);
  assertOkTikTokResponse(
    response,
    payload,
    "TikTok OAuth code exchange failed.",
  );

  return parseTikTokTokenBundle(payload);
}

export async function refreshTikTokAccessToken(refreshToken: string) {
  const config = ensureTikTokOAuthConfig();
  const response = await fetch(resolveTikTokOAuthTokenUrl(), {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
    },
    body: buildFormPayload({
      client_key: config.tiktokClientKey.trim(),
      client_secret: config.tiktokClientSecret.trim(),
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });

  const payload = await readResponseBody(response);
  assertOkTikTokResponse(
    response,
    payload,
    "TikTok OAuth token refresh failed.",
  );

  return parseTikTokTokenBundle(payload);
}

export async function fetchTikTokUserProfileIfAvailable(input: {
  accessToken: string;
  scope: string;
}) {
  const scopes = input.scope
    .split(",")
    .map((scope) => scope.trim())
    .filter(Boolean);
  if (!scopes.includes("user.info.basic")) {
    return {
      displayName: null,
      avatarUrl: null,
    } satisfies TikTokUserProfile;
  }

  const response = await fetch(
    `${resolveTikTokUserInfoUrl()}?fields=open_id,display_name,avatar_url`,
    {
      headers: {
        authorization: `Bearer ${input.accessToken}`,
      },
    },
  );
  const payload = await readResponseBody(response);
  assertOkTikTokResponse(
    response,
    payload,
    "TikTok user profile lookup failed.",
  );

  const data =
    typeof payload.data === "object" && payload.data !== null
      ? (payload.data as Record<string, unknown>)
      : {};
  const user =
    typeof data.user === "object" && data.user !== null
      ? (data.user as Record<string, unknown>)
      : {};

  return {
    displayName:
      typeof user.display_name === "string" && user.display_name.trim()
        ? user.display_name
        : null,
    avatarUrl:
      typeof user.avatar_url === "string" && user.avatar_url.trim()
        ? user.avatar_url
        : null,
  } satisfies TikTokUserProfile;
}
