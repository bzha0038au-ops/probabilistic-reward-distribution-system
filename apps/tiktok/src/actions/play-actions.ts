import type { AppRoute, AppState } from "../app-types";
import type { TikTokBackendClient } from "../tiktok-backend-client";

/** Shared action context for backend-authoritative TikTok gameplay actions. */
export interface PlayActionContext {
  state: AppState;
  backend: TikTokBackendClient;
  render: () => void;
  persistProgress: () => void;
  navigateToCurrentState: () => void;
  navigateToRoute: (route: AppRoute) => void;
  recordBeat: (message: string) => void;
}
