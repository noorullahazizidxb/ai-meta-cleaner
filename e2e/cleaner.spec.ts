import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const FIXTURES_DIR = path.resolve(
  __dirname,
  "../src/lib/metadata/__tests__/fixtures"
);

const FIXTURES = [
  { name: "ai-firefly.jpg", path: path.join(FIXTURES_DIR, "ai-firefly.jpg") },
  { name: "ai-sd-comfy.png", path: path.join(FIXTURES_DIR, "ai-sd-comfy.png") },
  { name: "ai-webp.webp", path: path.join(FIXTURES_DIR, "ai-webp.webp") },
];

const FORBIDDEN_STRINGS = [
  "c2pa",
  "trainedAlgorithmicMedia",
  "Negative prompt",
  "parameters",
  "Firefly",
];

test("inspects, cleans all 3 fixtures, and downloads stripped output", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });

  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(FIXTURES.map((f) => f.path));

  const cards = page.getByRole("listitem");
  await expect(cards).toHaveCount(3);

  // Each card finishes inspecting and shows detected AI signals
  for (let i = 0; i < FIXTURES.length; i++) {
    const card = cards.nth(i);
    await expect(card).toContainText(FIXTURES[i]!.name);
    await expect(card).toContainText(/\d+\s+AI signals?/i, { timeout: 10_000 });
    await expect(card).toContainText("Ready");
    await expect(card).not.toContainText("Inspecting…");
  }

  // Toolbar Clean all button should be enabled and show "Clean all" (not "Cleaning…")
  const cleanAllButton = page.getByRole("button", { name: "Clean all" });
  await expect(cleanAllButton).toBeEnabled();
  await cleanAllButton.click();

  // Each card shows Clean/Cleaned status and a reduced size (negative percentage diff)
  for (let i = 0; i < FIXTURES.length; i++) {
    const card = cards.nth(i);
    await expect(card).toContainText("Cleaned", { timeout: 10_000 });
    await expect(card).toContainText("Clean");
    await expect(card).toContainText(/→.*-\d/);
  }

  // Download the first cleaned file and verify forbidden metadata strings are absent
  const downloadPromise = page.waitForEvent("download");
  await cards.first().getByRole("button", { name: "Download" }).click();
  const download = await downloadPromise;
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();

  const downloadedBytes = fs.readFileSync(downloadPath!);
  expect(downloadedBytes.byteLength).toBeGreaterThan(0);
  const originalSize = fs.statSync(FIXTURES[0]!.path).size;
  expect(downloadedBytes.byteLength).toBeLessThan(originalSize);

  const latin1 = downloadedBytes.toString("latin1");
  for (const forbidden of FORBIDDEN_STRINGS) {
    expect(latin1).not.toContain(forbidden);
  }
});
