import { createPlayStateController } from "./play-state-controller";
import { createRenderController } from "./render-controller";
import { createRouterController } from "./router-controller";
import type { RouterController } from "./router-controller";
import { bindInteractionController } from "./interaction-controller";
import { bootstrapRuntimeController } from "./runtime-controller";
import { createSessionController } from "./session-controller";
import { createTikTokBackendClient } from "../tiktok-backend-client";

const STORAGE_KEY = "last-chance-progress";
const CAT_NAV_BG = "#0a0000";

interface AppControllerOptions {
  appRoot: HTMLDivElement;
  clientKey: string;
  backendApiBaseUrl: string;
  devBypassAuth: boolean;
}

export function startAppController(options: AppControllerOptions): void {
  const sessionController = createSessionController({
    clientKey: options.clientKey,
    storage: window.localStorage,
    storageKey: STORAGE_KEY,
  });
  const { state } = sessionController;
  const backend = createTikTokBackendClient({
    baseUrl: options.backendApiBaseUrl,
    clientKey: options.clientKey,
    getToken: () => state.live.appToken,
  });
  const playStateController = createPlayStateController({ state });
  let routerController!: RouterController;
  const renderController = createRenderController({
    appRoot: options.appRoot,
    state,
    getActionContext,
    getCurrentRouteHash: () => routerController.getCurrentRouteHash(),
  });
  routerController = createRouterController({
    getFallbackStage: playStateController.getFallbackStage,
    getCurrentRoute: playStateController.getCurrentRoute,
    applyRoute: playStateController.applyRoute,
    render: renderController.render,
  });

  bindInteractionController({
    appRoot: options.appRoot,
    state,
    getActionContext,
    navigateToRoute: (route) => routerController.navigateToRoute(route),
    render: renderController.render,
  });

  routerController.start();
  void bootstrapRuntimeController({
    clientKey: options.clientKey,
    backend,
    state,
    render: renderController.render,
    syncRouteToState: () => routerController.navigateToCurrentState({ replace: true }),
    recordBeat: sessionController.recordBeat,
    navigationBarColor: CAT_NAV_BG,
    devBypassAuth: options.devBypassAuth,
  });

  function getActionContext() {
    return sessionController.createActionContext(
      () => routerController.navigateToCurrentState(),
      (route) => routerController.navigateToRoute(route),
      backend,
      renderController.render,
    );
  }
}
