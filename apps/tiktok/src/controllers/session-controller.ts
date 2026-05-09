import type { AppRoute, AppState } from "../app-types";
import type { PlayActionContext } from "../actions";
import type { TikTokBackendClient } from "../tiktok-backend-client";
import {
  createInitialAppStateWithLiveSeed,
  loadProgress,
  persistProgress as persistStoredProgress,
} from "../state";

interface SessionControllerOptions {
  clientKey: string;
  storage: Storage;
  storageKey: string;
}

export interface SessionController {
  state: AppState;
  recordBeat: (message: string) => void;
  createActionContext: (
    navigateToCurrentState: () => void,
    navigateToRoute: (route: AppRoute) => void,
    backend: TikTokBackendClient,
    render: () => void,
  ) => PlayActionContext;
}

export function createSessionController(options: SessionControllerOptions): SessionController {
  const storedProgress = loadProgress(options.storage, options.storageKey);
  const state = createInitialAppStateWithLiveSeed(options.clientKey, storedProgress);

  const persistProgress = (): void => {
    persistStoredProgress(options.storage, options.storageKey, state);
  };

  const recordBeat = (message: string): void => {
    const stamp = new Date().toLocaleTimeString("en-AU", {
      hour: "2-digit",
      minute: "2-digit",
    });
    state.eventLog = [`${stamp} ${message}`, ...state.eventLog].slice(0, 6);
  };

  return {
    state,
    recordBeat,
    createActionContext: (navigateToCurrentState, navigateToRoute, backend, render) => ({
      state,
      backend,
      render,
      persistProgress,
      navigateToCurrentState,
      navigateToRoute,
      recordBeat,
    }),
  };
}
