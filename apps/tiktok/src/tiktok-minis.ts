const TIKTOK_MINI_GAME_SDK_URL = "https://connect.tiktok-minis.com/game/sdk.js";

export interface MenuButtonLayout {
  width: number;
  height: number;
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface LoginResult {
  code?: string | null;
}

export type SilentLoginResult =
  | { ok: true; code: string }
  | { ok: false; reason: string; message: string };

interface TikTokAsyncOptions<T> {
  success?: (result: T) => void;
  fail?: (error: unknown) => void;
  complete?: () => void;
}

interface AuthorizeOptions extends TikTokAsyncOptions<LoginResult> {
  scope: string;
}

interface NavigationBarColorOptions {
  frontColor: "#ffffff" | "#000000";
  backgroundColor: string;
}

interface TikTokMinisRuntimeSDK {
  init(params: { clientKey: string }): void;
  login(options: TikTokAsyncOptions<LoginResult>): void;
  authorize(options: AuthorizeOptions): void;
  canIUse?(feature: string): boolean;
  setNavigationBarColor?(
    options: NavigationBarColorOptions,
    callback?: (result: { is_success?: boolean }) => void,
  ): void;
  getMenuButtonBoundingClientRect?(): MenuButtonLayout;
  getLaunchOptionsSync?(): unknown;
}

interface TikTokMinisGlobal extends TikTokMinisRuntimeSDK {
  game?: TikTokMinisRuntimeSDK;
}

declare global {
  interface Window {
    TTMinis?: TikTokMinisGlobal;
  }
}

type InitializeResult =
  | { ok: true; sdk: TikTokMinisRuntimeSDK }
  | { ok: false; reason: "missing-client-key" | "sdk-load-failed" | "init-failed"; message: string };

let initPromise: Promise<InitializeResult> | null = null;
let initializedClientKey: string | null = null;

export async function initializeTikTokMinis(clientKey: string): Promise<InitializeResult> {
  const normalizedClientKey = normalizeClientKey(clientKey);
  if (!normalizedClientKey) {
    return {
      ok: false,
      reason: "missing-client-key",
      message:
        "Game configuration is missing. Please reopen the game from TikTok.",
    };
  }

  const existingSdk = getTikTokMinis();
  if (initializedClientKey === normalizedClientKey && existingSdk) {
    return { ok: true, sdk: existingSdk };
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const sdk = await loadSdk();
    if (!sdk) {
      return {
        ok: false,
        reason: "sdk-load-failed",
        message: "TikTok Minis SDK did not load.",
      } satisfies InitializeResult;
    }

    try {
      sdk.init({ clientKey: normalizedClientKey });
      initializedClientKey = normalizedClientKey;
      return { ok: true, sdk } satisfies InitializeResult;
    } catch (error: unknown) {
      return {
        ok: false,
        reason: "init-failed",
        message: `TTMinis.init failed: ${formatError(error)}`,
      } satisfies InitializeResult;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export function getTikTokMinis(): TikTokMinisRuntimeSDK | null {
  return resolveRuntimeSdk(window.TTMinis);
}

export async function loginTikTokMinisSilently(sdk: TikTokMinisRuntimeSDK): Promise<SilentLoginResult> {
  return new Promise((resolve) => {
    sdk.login({
      success: (result) => {
        const code = typeof result.code === "string" ? result.code.trim() : "";
        if (!code) {
          resolve({
            ok: false,
            reason: "missing-code",
            message: "TTMinis.login succeeded but no code was returned.",
          });
          return;
        }

        resolve({ ok: true, code });
      },
      fail: (error) => {
        resolve({
          ok: false,
          reason: "login-failed",
          message: `TTMinis.login failed: ${formatError(error)}`,
        });
      },
    });
  });
}

function normalizeClientKey(rawValue: string): string {
  const value = rawValue.trim();
  return value && value !== "undefined" ? value : "";
}

async function loadSdk(): Promise<TikTokMinisRuntimeSDK | null> {
  const existingSdk = getTikTokMinis();
  if (existingSdk) {
    return existingSdk;
  }

  const existingScript = document.querySelector<HTMLScriptElement>(
    `script[src="${TIKTOK_MINI_GAME_SDK_URL}"]`,
  );

  if (existingScript) {
    return waitForSdk(existingScript);
  }

  const script = document.createElement("script");
  script.src = TIKTOK_MINI_GAME_SDK_URL;
  document.head.append(script);
  return waitForSdk(script);
}

function waitForSdk(script: HTMLScriptElement): Promise<TikTokMinisRuntimeSDK | null> {
  return new Promise((resolve) => {
    const existingSdk = getTikTokMinis();
    if (existingSdk) {
      resolve(existingSdk);
      return;
    }

    const finish = () => resolve(getTikTokMinis());

    script.addEventListener("load", finish, { once: true });
    script.addEventListener("error", () => resolve(null), { once: true });
  });
}

function resolveRuntimeSdk(sdk: TikTokMinisGlobal | undefined): TikTokMinisRuntimeSDK | null {
  if (!sdk) {
    return null;
  }

  if (sdk.game) {
    return sdk.game;
  }

  return typeof sdk.init === "function" && typeof sdk.login === "function" ? sdk : null;
}

function formatError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  try {
    return JSON.stringify(error);
  } catch {
    return "Unknown error";
  }
}
