import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("/Users/siddchauhan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
const outputDir = path.resolve("test-artifacts");
const baseUrl = process.env.BASE_URL || "http://127.0.0.1:8808";
fs.mkdirSync(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const results = [];

async function runViewport(name, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.locator("#reset-button").click();
  await page.screenshot({ path: path.join(outputDir, `${name}-intake.png`), fullPage: true });

  const expectedLabels = ["Run profile", "Generate mapping", "Run dry-run", "Request approval", "Approve migration"];
  for (const label of expectedLabels) {
    await page.locator("#stage-action", { hasText: label }).click();
  }
  await page.locator("#interrupt-action").click();
  await page.locator("#stage-action", { hasText: "Retry remaining records" }).click();

  const stage = await page.locator("#stage-badge").textContent();
  const writes = await page.locator("#write-count").textContent();
  const quarantine = await page.locator("#quarantine-count").textContent();
  const readyProofs = await page.locator(".proof-card.passed").count();
  const interruptionHidden = await page.locator("#interrupt-action").isHidden();
  await page.screenshot({ path: path.join(outputDir, `${name}-completed.png`), fullPage: true });

  await page.reload({ waitUntil: "networkidle" });
  const persistedStage = await page.locator("#stage-badge").textContent();
  await page.locator("#rollback-action").click();
  const rollbackStage = await page.locator("#stage-badge").textContent();
  const rollbackWrites = await page.locator("#write-count").textContent();

  results.push({ name, stage, writes, quarantine, readyProofs, interruptionHidden, persistedStage, rollbackStage, rollbackWrites, consoleErrors, pageErrors });
  await context.close();
}

await runViewport("desktop", { width: 1440, height: 1050 });
await runViewport("mobile", { width: 390, height: 844 });
await browser.close();

for (const result of results) {
  if (result.stage !== "Verified") throw new Error(`${result.name}: expected Verified, received ${result.stage}`);
  if (!result.interruptionHidden) throw new Error(`${result.name}: interruption action should be hidden after completion`);
  if (result.persistedStage !== "Verified") throw new Error(`${result.name}: persistence failed`);
  if (result.rollbackStage !== "Rolled back" || result.rollbackWrites !== "0") throw new Error(`${result.name}: rollback failed`);
  if (result.consoleErrors.length || result.pageErrors.length) throw new Error(`${result.name}: browser errors ${JSON.stringify(result)}`);
}

console.log(JSON.stringify(results, null, 2));
