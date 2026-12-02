import { expect, test, type Locator } from "@playwright/test";
import { sampleMatchScript } from "../src/app/(game)/mac/sample-script";

const script = sampleMatchScript();
const goal = script.actions.find((action) => action.kind === "goal")!;
const celebration = script.actions.find((action) => action.kind === "celebration" && action.t > goal.t)!;
const replayStart = celebration.t + celebration.duration;

async function seek(slider: Locator, position: number) {
  await slider.evaluate((input: HTMLInputElement, ms) => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setValue.call(input, String(ms));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, position);
  await expect(slider).toHaveValue(String(position));
}

for (const enabled of [true, false]) {
  test(`Gol tekrarı ${enabled ? "açıkken skor ve spiker sabit kalır, sarma tekrarı atlar" : "kapalıyken oynatılmaz"}`, async ({ page }) => {
    const now = new Date("2026-12-02T12:00:00Z");
    await page.addInitScript(() => localStorage.setItem("futballion.match-quality", "2d"));
    await page.clock.install({ time: now });
    await page.goto("/mac/canli");

    const player = page.getByRole("region", { name: "Canlı maç oynatıcısı" });
    const pause = player.getByRole("button", { name: "Durdur", exact: true });
    await expect(pause).toBeVisible({ timeout: 15_000 });
    await pause.press("Enter");
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
    if (!enabled) {
      await player.getByText("Yayın ayarları", { exact: true }).press("Enter");
      await player.getByRole("button", { name: "Gol tekrarları: Açık" }).press("Enter");
      await expect(player.getByRole("button", { name: "Gol tekrarları: Kapalı" })).toHaveAttribute("aria-pressed", "false");
    }

    const slider = player.getByRole("slider", { name: "Oynatma konumu" });
    const replay = player.getByText("TEKRAR", { exact: true });
    const score = player.getByLabel(`Skor ${goal.score.home} – ${goal.score.away}`);
    const commentary = player.locator('[aria-label="Spiker altyazıları"] [aria-live="polite"]');
    const beforeGoal = Math.max(0, goal.t - 1_000);
    await seek(slider, beforeGoal);
    await player.getByRole("button", { name: "Oynat", exact: true }).press("Enter");
    await page.clock.fastForward(replayStart - beforeGoal - 500);
    await expect(score).toBeVisible();
    await expect(replay).toHaveCount(0);
    const lastLine = await commentary.textContent();

    await page.clock.fastForward(1_000);
    await expect(score).toBeVisible();
    if (enabled) {
      await expect(replay).toBeVisible();
      await expect(commentary).toHaveText(lastLine!);
      await page.clock.fastForward(1_000);
      await expect(replay).toBeVisible();
      await expect(score).toBeVisible();
      await expect(commentary).toHaveText(lastLine!);
      await seek(slider, replayStart + 2_000);
    }
    await expect(replay).toHaveCount(0);
    await page.clock.fastForward(1_000);
    await expect(replay).toHaveCount(0);
  });
}
