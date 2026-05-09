/* Playwright manual capture for `#/play/blackjack/table`.
 *
 * Drives the table through betting → dealing → player → dealer → result and
 * grabs screenshots at each beat so we can eyeball the new card animation
 * + dealer pacing.
 */
import { chromium } from "/Users/bill/project/reward system/node_modules/.pnpm/playwright@1.59.1/node_modules/playwright/index.mjs";
import { mkdirSync } from "node:fs";

const ART_DIR = ".artifacts/blackjack-anim";
mkdirSync(ART_DIR, { recursive: true });

const VIEWPORT = { width: 390, height: 844 };
const URL = "http://localhost:3005/";
const CASH = 200;

async function setupSeat(page) {
  // Skip ticket flow: open intro, jump to ticket-win then face-blackjack to reach the hall.
  // Easier: programmatically rebuild state by setting hash and using existing hooks.
  await page.goto(URL + "#/play/intro", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);

  // Use testing hook to pretend we have the cash + reach blackjack lounge.
  await page.evaluate((cash) => {
    const w = window;
    if (typeof w.advanceTime === "function") {
      // not strictly needed
    }
    // Dispatch the same actions the user would: navigate hash to blackjack hall
    location.hash = "#/play/blackjack/hall";
  }, CASH);
  await page.waitForTimeout(400);

  // The hall view requires `play.scratchTotal` >= seat min. Patch via state controller.
  // Use the test hook: we can re-render after mutating localStorage / state.
  // The simplest path: call into the dataset by clicking through hall buttons after we've set scratchTotal.
  // The app exposes `render_game_to_text` which doesn't mutate. We need to hand-fake state by clicking faceRex from ticket-win.
  // Workaround: navigate to ticket-win which sets scratchTotal=120, then click PLAY BLACKJACK.
  await page.goto(URL + "#/play/ticket-win", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);
  await page.click('[data-action="face-blackjack"]');
  await page.waitForTimeout(400);

  // Sit at the alley (cheapest table)
  await page.click('[data-action="bj-select-table"][data-table="alley"]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${ART_DIR}/01-buyin-modal.png`, fullPage: false });
  await page.click('[data-action="bj-confirm-seat"]');
  await page.waitForTimeout(400);
}

(async () => {
  const browser = await chromium.launch({
    executablePath:
      "/Users/bill/Library/Caches/ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-mac-arm64/chrome-headless-shell",
  });
  const ctx = await browser.newContext({ viewport: VIEWPORT });
  const page = await ctx.newPage();
  page.on("pageerror", (err) => console.error("pageerror:", err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") console.error("console.error:", msg.text());
  });

  await setupSeat(page);
  await page.screenshot({ path: `${ART_DIR}/02-seated-betting.png` });

  // Bump bet up a bit
  await page.click('[data-action="blackjack-add-bet"][data-delta="10"]');
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${ART_DIR}/03-bet-staged.png` });

  // DEAL
  await page.click('[data-action="blackjack-deal"]');
  // Capture mid-deal animation (~150ms after click, while cards are flying in)
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${ART_DIR}/04-dealing-mid.png` });
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${ART_DIR}/05-dealing-settled.png` });

  // Try a HIT (should animate a single card in)
  const hitButton = page.locator('[data-action="blackjack-hit"]');
  if (await hitButton.count()) {
    await hitButton.click();
    await page.waitForTimeout(160);
    await page.screenshot({ path: `${ART_DIR}/06-after-hit-mid.png` });
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${ART_DIR}/07-after-hit-settled.png` });
  }

  // STAND – sequential dealer turn
  const standButton = page.locator('[data-action="blackjack-stand"]');
  if (await standButton.count()) {
    await standButton.click();
    await page.waitForTimeout(280);
    await page.screenshot({ path: `${ART_DIR}/08-stand-flip.png` });
    await page.waitForTimeout(750);
    await page.screenshot({ path: `${ART_DIR}/09-stand-mid-draw.png` });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `${ART_DIR}/10-stand-settled.png` });
  }

  // Capture result phase actions panel
  await page.screenshot({ path: `${ART_DIR}/11-result-actions.png`, fullPage: true });

  // One more pass: take a fresh-deal capture to lock the deal-stagger animation.
  const nextButton = page.locator('[data-action="blackjack-next"]');
  if (await nextButton.count()) {
    await nextButton.click();
    await page.waitForTimeout(220);
    await page.click('[data-action="blackjack-add-bet"][data-delta="5"]').catch(() => {});
    await page.waitForTimeout(120);
    await page.click('[data-action="blackjack-deal"]').catch(() => {});
    await page.waitForTimeout(80);
    await page.screenshot({ path: `${ART_DIR}/12-second-deal-early.png` });
    await page.waitForTimeout(140);
    await page.screenshot({ path: `${ART_DIR}/13-second-deal-mid.png` });
    await page.waitForTimeout(420);
    await page.screenshot({ path: `${ART_DIR}/14-second-deal-settled.png` });
  }

  await browser.close();
  console.log("OK – screenshots in", ART_DIR);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
