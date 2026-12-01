import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const [destination, baseUrl = "http://127.0.0.1:3100"] = process.argv.slice(2);
if (!destination) throw new Error("Ekran görüntülerinin yazılacağı klasörü belirtin.");
await mkdir(destination, { recursive: true });

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

try {
  const results = [];
  for (const [device, viewport, deviceScaleFactor] of [
    ["masaüstü", { width: 1280, height: 900 }, 1],
    ["telefon görünümü", { width: 390, height: 844 }, 3],
  ]) {
    const page = await browser.newPage({
      viewport, deviceScaleFactor,
      storageState: process.env.FUTBALLION_FIGURE_E2E_STORAGE_STATE,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error" && message.text().includes("Shader Error")) errors.push(message.text());
    });

    const liveOnly = process.env.FUTBALLION_STADIUM_LIVE_ONLY === "1";
    await page.goto(new URL(liveOnly ? "/mac/canli" : "/mac/3d-demo", baseUrl).href);
    if (new URL(page.url()).pathname === "/giris") {
      throw new Error("Stadyum önizlemesi için onaylı oturum gerekli. FUTBALLION_FIGURE_E2E_STORAGE_STATE ayarlayın.");
    }
    const preview = liveOnly ? page.getByRole("region", { name: "Canlı maç oynatıcısı" }) : page.getByTestId("stadium-preview");
    const canvas = preview.locator("canvas");
    const broadcastSettings = page.getByText("Yayın ayarları", { exact: true });
    if (liveOnly) await broadcastSettings.click();
    if (!liveOnly && device === "masaüstü") {
      for (const variant of ["league", "premium", "training", "final"]) {
        await page.getByLabel("Stadyum varyasyonu").selectOption(variant);
        await expect(preview).toHaveAttribute("data-stadium-variant", variant);
        await page.getByRole("button", { name: "Kuş bakışı", exact: true }).click();
        await expect(canvas).toHaveAttribute("data-stadium-fps", /[0-9]/);
        await preview.screenshot({ path: join(destination, `varyasyon-${variant}.png`), timeout: 45_000 });
      }
      await page.getByLabel("Stadyum varyasyonu").selectOption("league");
      for (const mode of ["Taktik", "Kale arkası", "Sinematik", "Yayın"]) {
        await page.getByRole("button", { name: mode, exact: true }).click();
        await expect(page.getByRole("button", { name: mode, exact: true })).toHaveAttribute("aria-pressed", "true");
      }
    }

    for (const quality of ["low", "medium", "high", "ultra"]) {
      await page.getByLabel("Görüntü kalitesi").selectOption(quality);
      await expect(canvas).toHaveAttribute("data-stadium-quality", quality, { timeout: 45_000 });
      const samples = [];
      for (let sample = 0; sample < 4; sample++) {
        await page.waitForTimeout(450);
        samples.push(await canvas.evaluate(({ dataset }) => ({
          fps: Number(dataset.stadiumFps), calls: Number(dataset.stadiumCalls),
          triangles: Number(dataset.stadiumTriangles), textureMiB: Number(dataset.stadiumTextureMib),
        })));
      }
      const mean = (key) => samples.reduce((sum, sample) => sum + sample[key], 0) / samples.length;
      results.push({ cihaz: device, kalite: quality, fps: mean("fps").toFixed(1),
        çizim: mean("calls").toFixed(1), üçgen: mean("triangles").toFixed(1), çimMiB: mean("textureMiB").toFixed(1) });
      if (device === "masaüstü") {
        if (liveOnly) await broadcastSettings.click();
        await canvas.screenshot({ path: join(destination, `${liveOnly ? "canli" : "kalite"}-${quality}.png`), timeout: 45_000 });
        if (liveOnly) await broadcastSettings.click();
      }
    }
    expect(errors).toEqual([]);
    await page.close();
  }
  await writeFile(join(destination, "performans.json"), JSON.stringify(results, null, 2) + "\n");
  console.table(results);
} finally {
  await browser.close();
}
