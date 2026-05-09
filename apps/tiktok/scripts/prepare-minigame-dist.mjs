import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

const appRoot = resolve(import.meta.dirname, "..");
const distDir = join(appRoot, "dist");
const distIndexPath = join(distDir, "index.html");
const envPath = join(appRoot, ".env.local");
const ttdxBinaryPath = join(appRoot, "node_modules", ".bin", "ttdx");

const mode = process.argv[2];

if (mode !== "debug" && mode !== "build") {
  throw new Error("Usage: node ./scripts/prepare-minigame-dist.mjs <debug|build>");
}

const env = parseEnv(readFileSync(envPath, "utf8"));
const clientKey = env.VITE_TIKTOK_CLIENT_KEY?.trim();

if (!clientKey) {
  throw new Error("VITE_TIKTOK_CLIENT_KEY must be set in apps/tiktok/.env.local.");
}

sanitizeDistIndexHtml();
writeMinigameConfig({
  clientKey,
  gameName: env.VITE_TIKTOK_GAME_NAME?.trim() || "Reward TikTok Starter",
  iconUrl:
    env.VITE_TIKTOK_GAME_ICON_URL?.trim() || "https://placehold.co/512x512/png?text=Reward",
  description:
    env.VITE_TIKTOK_GAME_DESCRIPTION?.trim() || "Reward TikTok game local debug build.",
  privacyUrl:
    env.VITE_TIKTOK_PRIVACY_URL?.trim() ||
    "https://www.tiktok.com/legal/page/global/privacy-policy/en",
  tosUrl:
    env.VITE_TIKTOK_TOS_URL?.trim() ||
    "https://www.tiktok.com/legal/page/global/terms-of-service/en",
});

if (mode === "debug") {
  execFileSync(ttdxBinaryPath, ["minigame", "debug"], {
    cwd: distDir,
    stdio: "inherit",
  });
} else {
  execFileSync(ttdxBinaryPath, ["minigame", "build:after"], {
    cwd: distDir,
    stdio: "inherit",
  });
}

function sanitizeDistIndexHtml() {
  const html = readFileSync(distIndexPath, "utf8");
  const sanitizedHtml = html.replace(
    /<script id="minis-meta" type="application\/json">[\s\S]*?<\/script>\s*/i,
    "",
  );
  writeFileSync(distIndexPath, sanitizedHtml, "utf8");
}

function writeMinigameConfig({
  clientKey,
  gameName,
  iconUrl,
  description,
  privacyUrl,
  tosUrl,
}) {
  const config = {
    orientation: "VERTICAL",
    dev: {
      clientKey,
      name: gameName,
      iconUrl,
      desc: description,
      ppLink: privacyUrl,
      tosLink: tosUrl,
    },
  };

  writeFileSync(join(distDir, "minigame.config.json"), `${JSON.stringify(config, null, 2)}\n`, "utf8");
}

function parseEnv(rawEnv) {
  const entries = rawEnv
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const separatorIndex = line.indexOf("=");
      if (separatorIndex === -1) {
        return null;
      }

      const key = line.slice(0, separatorIndex).trim();
      const value = line.slice(separatorIndex + 1).trim();
      return [key, stripOptionalQuotes(value)];
    })
    .filter(Boolean);

  return Object.fromEntries(entries);
}

function stripOptionalQuotes(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }

  return value;
}
