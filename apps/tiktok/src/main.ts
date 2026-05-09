import "./style.css";

import { startAppController } from "./controllers";

const clientKey = import.meta.env.VITE_TIKTOK_CLIENT_KEY?.trim() ?? "";
const backendApiBaseUrl = import.meta.env.VITE_TIKTOK_API_BASE_URL?.trim() ?? "";
const envDevBypassAuth =
  import.meta.env.VITE_TIKTOK_DEV_BYPASS_AUTH?.trim().toLowerCase() ?? "";
const appRootElement = document.querySelector<HTMLDivElement>("#app");

if (!appRootElement) {
  throw new Error("Could not find #app root element.");
}

startAppController({
  appRoot: appRootElement,
  clientKey,
  backendApiBaseUrl,
  devBypassAuth:
    envDevBypassAuth === "1" ||
    envDevBypassAuth === "true" ||
    new URLSearchParams(window.location.search).get("devPreview") === "1",
});
