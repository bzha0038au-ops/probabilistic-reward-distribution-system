import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(appRoot, "..", "..");
const artifactsDir = path.join(appRoot, ".artifacts", "market-smoke");
const baseUrl = process.env.MARKET_SMOKE_URL ?? "http://localhost:3004";

mkdirSync(artifactsDir, { recursive: true });

const scratchBuffKinds = new Map([
  ["double_token", "scratch_double"],
  ["lucky_chip", "lucky_chip"],
]);

function resolvePlaywrightEntry() {
  const pnpmDir = path.join(repoRoot, "node_modules", ".pnpm");
  const entry = readdirSync(pnpmDir).find((name) => name.startsWith("playwright@"));
  if (!entry) {
    throw new Error(`Playwright package not found under ${pnpmDir}`);
  }
  return path.join(pnpmDir, entry, "node_modules", "playwright", "index.mjs");
}

function resolveHeadlessShell() {
  const cacheDir = path.join(os.homedir(), "Library", "Caches", "ms-playwright");
  if (!existsSync(cacheDir)) {
    return undefined;
  }

  const candidates = readdirSync(cacheDir)
    .filter((name) => name.startsWith("chromium_headless_shell-"))
    .sort()
    .reverse();

  for (const entry of candidates) {
    const binary = path.join(cacheDir, entry, "chrome-headless-shell-mac-arm64", "chrome-headless-shell");
    if (existsSync(binary)) {
      return binary;
    }
  }

  return undefined;
}

const { chromium } = await import(pathToFileURL(resolvePlaywrightEntry()).href);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForTestingHook(page) {
  await page.waitForFunction(() => typeof window.render_game_to_text === "function");
}

async function readState(page) {
  const raw = await page.evaluate(() => window.render_game_to_text?.() ?? "{}");
  return JSON.parse(raw);
}

async function waitForRoute(page, expectedHash) {
  await page.waitForFunction((hash) => window.location.hash === hash, expectedHash);
}

async function capture(page, name) {
  await page.screenshot({
    path: path.join(artifactsDir, `${name}.png`),
    fullPage: true,
  });
}

async function gotoClean(page, hash) {
  await page.goto(`${baseUrl}${hash}`, { waitUntil: "domcontentloaded" });
  await waitForTestingHook(page);
  await sleep(250);
}

function assertDirectLoad(state) {
  assert.equal(state.activeTab, "market");
  assert.equal(state.storyDay, 1);
  assert.ok(Array.isArray(state.market.dealIds));
  assert.ok(state.market.dealIds.length >= 2 && state.market.dealIds.length <= 3);
}

async function rerollUntilScratchBuff(page) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const state = await readState(page);
    const scratchDealId = state.market.dealIds.find((id) => scratchBuffKinds.has(id));
    if (scratchDealId) {
      return {
        storyDay: state.storyDay,
        dealId: scratchDealId,
        pendingKind: scratchBuffKinds.get(scratchDealId),
      };
    }
    await page.evaluate(() => window.market?.rerollDay?.());
    await sleep(150);
  }

  throw new Error("Could not find a scratch-market buff within 12 rerolls.");
}

async function main() {
  const browser = await chromium.launch({
    executablePath: resolveHeadlessShell(),
  });

  const page = await browser.newPage({ viewport: { width: 430, height: 932 } });
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (error) => {
    consoleErrors.push(error.message);
  });

  const report = {
    directLoad: null,
    introRoundTrip: null,
    purchaseReload: null,
    buffCarryover: null,
    consoleErrors,
  };

  await gotoClean(page, "#/market");
  const directLoad = await readState(page);
  assertDirectLoad(directLoad);
  await capture(page, "01-market-direct");
  report.directLoad = {
    route: directLoad.route,
    storyDay: directLoad.storyDay,
    dealIds: directLoad.market.dealIds,
  };

  await gotoClean(page, "#/play/intro");
  await gotoClean(page, "#/market");
  await waitForRoute(page, "#/market");
  await capture(page, "02-market-from-intro");

  const chosen = await rerollUntilScratchBuff(page);
  await page.click(`[data-action="buy-deal"][data-deal-id="${chosen.dealId}"]`);
  await sleep(200);
  const postPurchase = await readState(page);
  assert.ok(postPurchase.market.takenDealIds.includes(chosen.dealId));
  await capture(page, "03-market-taken");

  await page.reload({ waitUntil: "domcontentloaded" });
  await waitForTestingHook(page);
  await sleep(250);
  const reloadedMarket = await readState(page);
  assert.equal(reloadedMarket.storyDay, chosen.storyDay);
  assert.ok(reloadedMarket.market.takenDealIds.includes(chosen.dealId));
  report.purchaseReload = {
    storyDay: reloadedMarket.storyDay,
    dealId: chosen.dealId,
    takenDealIds: reloadedMarket.market.takenDealIds,
  };

  await page.click('[data-action="leave-market"]');
  await waitForRoute(page, "#/play/intro");
  const introReturn = await readState(page);
  assert.equal(introReturn.activeTab, "play");
  assert.equal(introReturn.stage, "intro");
  await capture(page, "04-intro-return");
  report.introRoundTrip = {
    route: introReturn.route,
    stage: introReturn.stage,
  };

  await page.click('[data-action="start-run"]');
  await page.waitForFunction(() => window.location.hash.startsWith("#/play/ticket"));
  await sleep(400);
  const ticketState = await readState(page);
  assert.equal(ticketState.stage, "ticket");
  assert.ok(ticketState.pendingBuffs.includes(chosen.pendingKind));
  await capture(page, "05-ticket-with-buff");
  report.buffCarryover = {
    route: ticketState.route,
    pendingBuffs: ticketState.pendingBuffs,
    expectedKind: chosen.pendingKind,
  };

  writeFileSync(path.join(artifactsDir, "report.json"), JSON.stringify(report, null, 2));

  if (consoleErrors.length > 0) {
    throw new Error(`Console errors detected:\n${consoleErrors.join("\n")}`);
  }

  await browser.close();
}

await main();
