import type { AppState } from "../app-types";
import { initializeTikTokMinis, loginTikTokMinisSilently } from "../tiktok-minis";
import type { TikTokBackendClient } from "../tiktok-backend-client";
import {
  cacheBlackjackLobbyMetadata,
  syncAppStateFromBackendBootstrap,
} from "../tiktok-backend-sync";

interface RuntimeControllerOptions {
  clientKey: string;
  backend: TikTokBackendClient;
  state: AppState;
  render: () => void;
  syncRouteToState: () => void;
  recordBeat: (message: string) => void;
  navigationBarColor: string;
  devBypassAuth: boolean;
}

export async function bootstrapRuntimeController(options: RuntimeControllerOptions): Promise<void> {
  if (options.devBypassAuth) {
    applyDevPreviewBypass(options);
    return;
  }

  if (!options.clientKey) {
    options.state.live.authStatus = "error";
    options.state.live.sessionKind = "none";
    options.state.live.authMessage = "This version is unavailable.";
    options.state.live.dashboardMessage = "Please reopen the game from TikTok.";
    options.state.live.displayName = null;
    options.recordBeat("Game unavailable: missing client key.");
    options.render();
    return;
  }

  const result = await initializeTikTokMinis(options.clientKey);
  if (!result.ok) {
    options.state.runtimeMode = "preview";
    options.state.runtimeMessage = "Can't start right now. Please try again.";
    options.state.live.authStatus = "error";
    options.state.live.sessionKind = "none";
    options.state.live.authMessage = "Can't sign in right now.";
    options.state.live.dashboardMessage = "Please try again in a moment.";
    options.state.live.displayName = null;
    options.recordBeat("Startup failed.");
    options.render();
    return;
  }

  options.state.runtimeMode = "tiktok";
  options.state.runtimeMessage = "Welcome back. Loading your session...";
  options.state.live.authStatus = "loading";
  options.state.live.sessionKind = "none";
  options.state.live.authMessage = "Signing you in...";
  options.state.live.dashboardMessage = "Your session will load automatically.";
  options.state.live.displayName = null;

  if (result.sdk.canIUse?.("setNavigationBarColor") && result.sdk.setNavigationBarColor) {
    result.sdk.setNavigationBarColor({
      frontColor: "#ffffff",
      backgroundColor: options.navigationBarColor,
    });
  }

  const silentLoginResult = await loginTikTokMinisSilently(result.sdk);
  if (silentLoginResult.ok) {
    options.state.live.silentLoginCode = silentLoginResult.code;
    try {
      const bootstrap = await options.backend.silentLogin({
        code: silentLoginResult.code,
        locale: options.state.locale,
      });
      syncAppStateFromBackendBootstrap(options.state, bootstrap);
      if (
        bootstrap.activeContext.kind === "blackjack" &&
        options.state.play.blackjackLobbyTables.length === 0
      ) {
        try {
          const lobby = await options.backend.enterBlackjack("landing");
          cacheBlackjackLobbyMetadata(options.state, lobby);
        } catch (error) {
          options.state.live.dashboardMessage = "Blackjack tables are still loading.";
          options.state.runtimeMessage = formatBackendAuthError(error);
        }
      }
      options.syncRouteToState();
      options.recordBeat("Signed in.");
    } catch (error) {
      options.state.live.authStatus = "error";
      options.state.live.sessionKind = "none";
      options.state.live.authMessage = "Sign-in failed.";
      options.state.live.dashboardMessage = "Please try again.";
      options.state.live.silentLoginCode = null;
      options.state.live.displayName = null;
      options.state.runtimeMessage = formatBackendAuthError(error);
      options.recordBeat("Backend sign-in failed.");
    }
  } else {
    options.state.live.authStatus = "error";
    options.state.live.sessionKind = "none";
    options.state.live.authMessage = "Sign-in failed.";
    options.state.live.dashboardMessage = "Please try again.";
    options.state.live.silentLoginCode = null;
    options.state.live.displayName = null;
    options.state.runtimeMessage = "We couldn't sign you in. Please try again.";
    options.recordBeat("Sign-in failed.");
  }

  options.recordBeat("Game ready.");
  options.render();
}

function formatBackendAuthError(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return "We couldn't sign you in. Please try again.";
}

function applyDevPreviewBypass(options: RuntimeControllerOptions): void {
  options.state.runtimeMode = "preview";
  options.state.runtimeMessage = "Guest preview mode is active.";
  options.state.live.authStatus = "ready";
  options.state.live.sessionKind = "guest";
  options.state.live.authMessage = "Guest session ready.";
  options.state.live.dashboardMessage =
    "Guest mode is enabled for local page work. Backend-only actions may stay disabled.";
  options.state.live.silentLoginCode = null;
  options.state.live.appToken = null;
  options.state.live.appUserId = null;
  options.state.live.displayName = null;
  options.state.live.tiktokOpenId = null;
  options.state.live.sessionExpiresAt = null;
  options.recordBeat("Guest preview mode.");
  options.render();
}
