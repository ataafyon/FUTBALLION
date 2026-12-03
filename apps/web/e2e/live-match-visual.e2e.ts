import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { matchTimeAt } from "@futballion/match-script";
import { readFile, writeFile } from "node:fs/promises";
import { sampleMatchScript } from "../src/app/(game)/mac/sample-script";

test.use({
  viewport: { width: 1280, height: 720 },
  launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
  storageState: process.env.FUTBALLION_FIGURE_E2E_STORAGE_STATE,
});

async function pixelHealth(page: Page, png: Buffer) {
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { width, height } = canvas;
    const { data } = context.getImageData(0, 0, width, height);
    const center = (Math.floor(height / 2) * width + Math.floor(width / 2)) * 4;
    let black = 0;
    let varied = false;
    // Her pikseli taramak yavaş; 3 piksellik adımla örneklemek sağlık kontrolü için yeterli.
    const step = 3;
    let sampled = 0;
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        sampled++;
        const i = (y * width + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        if (r === 0 && g === 0 && b === 0) black++;
        // Yuvarlak kenarlar ve üstteki gol yazısı boş sahayı dolu göstermesin.
        if (x > width * 0.05 && x < width * 0.95 && y > height * 0.15 && y < height * 0.95
          && (r !== data[center] || g !== data[center + 1] || b !== data[center + 2])) varied = true;
      }
    }
    return { blackRatio: black / sampled, varied };
  }, png.toString("base64"));
}

async function attachReferenceComparison(
  page: Page, info: TestInfo, label: string, actual: Buffer,
  crop: [number, number, number, number],
) {
  const referencePath = process.env.FUTBALLION_STADIUM_REFERENCE;
  if (!referencePath) return;
  const reference = await readFile(referencePath);
  const comparison = await page.evaluate(async ({ reference, actual, crop }) => {
    const [before, after] = await Promise.all([reference, actual].map(async (base64) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      return image;
    }));
    const canvas = document.createElement("canvas");
    const [x, y, width, height] = crop;
    const referenceWidth = Math.round(after.height * width / height);
    canvas.width = referenceWidth + after.width;
    canvas.height = after.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(before, x, y, width, height, 0, 0, referenceWidth, after.height);
    ctx.drawImage(after, referenceWidth, 0);
    return canvas.toDataURL().split(",")[1]!;
  }, { reference: reference.toString("base64"), actual: actual.toString("base64"), crop });
  const file = info.outputPath(`referans-${label}.png`);
  await writeFile(file, Buffer.from(comparison, "base64"));
  await info.attach(`Referans ve oyun – ${label}`, { path: file, contentType: "image/png" });
}

test("Figürün altı dönüş açısı", async ({ page }, info) => {
  test.setTimeout(120_000);
  const shaderErrors: string[] = [];
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() === "error" && text.includes("Shader Error")) shaderErrors.push(text);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/mac/3d-demo/figur");
  test.skip(new URL(page.url()).pathname === "/giris", "Figür önizlemesi onaylı oturum gerektiriyor.");
  const preview = page.getByTestId("figure-preview");
  const angles = page.getByRole("group", { name: "Kamera açısı" });
  const images: Buffer[] = [];
  for (const [file, label] of [["on", "Ön"], ["on-uc-ceyrek", "3/4 ön"], ["sag", "Sağ"],
    ["arka-uc-ceyrek", "3/4 arka"], ["arka", "Arka"], ["sol", "Sol"]]) {
    await angles.getByRole("button", { name: label, exact: true }).click();
    await preview.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const png = await preview.screenshot({ path: info.outputPath(`figur-${file}.png`) });
    expect((await pixelHealth(page, png)).varied).toBe(true);
    images.push(png);
    await info.attach(`Figür – ${label}`, { body: png, contentType: "image/png" });
  }
  expect(images[0]!.equals(images[4]!)).toBe(false);
  expect(shaderErrors).toEqual([]);
});

test("Dört stadyum varyasyonu referansla karşılaştırılır", async ({ page }, info) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/mac/3d-demo");
  await page.waitForURL((url) => url.pathname === "/giris" || url.pathname === "/mac/3d-demo");
  test.skip(new URL(page.url()).pathname === "/giris", "Stadyum demosu onaylı oturum gerektiriyor.");
  const preview = page.getByTestId("stadium-preview");
  await page.getByRole("button", { name: "Durdur", exact: true }).click();
  await page.getByRole("button", { name: "Kuş bakışı", exact: true }).click();
  const canvas = preview.locator("canvas");
  await expect(canvas).toHaveAttribute("data-camera-moving", "false");
  const variants = [
    { key: "league", label: "Standart Lig", crop: [25, 746, 231, 119] },
    { key: "premium", label: "Premium Arena", crop: [273, 746, 229, 119] },
    { key: "training", label: "Antrenman Sahası", crop: [518, 746, 226, 119] },
    { key: "final", label: "Kupa Finali", crop: [762, 746, 224, 119] },
  ] as const;
  for (const { key, label, crop } of variants) {
    await page.getByLabel("Stadyum varyasyonu").selectOption(key);
    await expect(preview).toHaveAttribute("data-stadium-variant", key);
    await canvas.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const png = await canvas.screenshot({ path: info.outputPath(`varyasyon-${key}.png`) });
    expect((await pixelHealth(page, png)).varied).toBe(true);
    await info.attach(`Stadyum – ${label}`, { body: png, contentType: "image/png" });
    await attachReferenceComparison(page, info, label, png, [...crop]);
  }
});

for (const mode of ["yayin", "2d"] as const) {
  test(`${mode === "yayin" ? "Yayın" : "2D"} sahası dört maç anında görüntü verir`, async ({ page }, info) => {
    // Yazılımla WebGL (swiftshader) CI'da yavaş: dört an + sayfa yükü için geniş süre.
    test.setTimeout(240_000);
    const script = sampleMatchScript();
    const moments = [
      { name: "00-baslangic", action: script.actions[0] },
      { name: "01-ilk-sut", action: script.actions.find(({ kind }) => kind === "shot") },
      { name: "02-ilk-gol", action: script.actions.find(({ kind }) => kind === "goal") },
      { name: "03-devre-arasi", action: script.actions.find(({ kind }) => kind === "half_time") },
    ];

    await page.emulateMedia({ reducedMotion: "reduce" });
    if (mode === "2d") {
      // 2D çekimleri, başlangıçta 3D tuvalin yüklenmesine bağlı kalmasın.
      await page.addInitScript(() => localStorage.setItem("futballion.match-quality", "2d"));
    }
    await page.goto("/mac/canli");
    const player = page.getByRole("region", { name: "Canlı maç oynatıcısı" });
    await player.getByRole("button", { name: "Durdur", exact: true }).click();
    await expect(player.getByRole("button", { name: "Oynat", exact: true })).toBeVisible();
    if (mode === "2d") await expect(player.getByRole("button", { name: "3D’ye geç" })).toBeVisible();

    const field = mode === "yayin" ? player.locator("canvas") : player.locator("div:has(> [data-ball])");
    await expect(field).toBeVisible({ timeout: 30_000 });
    const slider = player.getByRole("slider", { name: "Oynatma konumu" });
    for (const { name, action } of moments) {
      await test.step(name, async () => {
        if (!action) throw new Error(`Örnek maçta ${name} olayı bulunamadı.`);
        const ms = name === "00-baslangic" ? 0 : action.t + Math.floor((action.windupMs ?? 0) + 1);
        await slider.evaluate((element: HTMLInputElement, position) => {
          // React'in izlediği değeri hedeften farklı tut, sonra tarayıcının input olayını gönder.
          element.value = position === 0 ? "1" : "0";
          const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
          setValue.call(element, String(position));
          element.dispatchEvent(new Event("input", { bubbles: true }));
        }, ms);
        await expect(slider).toHaveValue(String(ms));
        const { minute, second } = matchTimeAt(script, ms);
        await expect(slider).toHaveAttribute("aria-valuetext", `${minute}. dakika, ${second}. saniye`);
        if (action.kind === "goal") await expect(player.getByText("GOL!", { exact: true })).toBeVisible();
        await field.evaluate(() => new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }));

        const png = await field.screenshot({ path: info.outputPath(`${mode}-${name}.png`) });
        const { blackRatio, varied } = await pixelHealth(page, png);
        expect.soft(blackRatio, `${name}: saf siyah piksel oranı`).toBeLessThanOrEqual(mode === "yayin" ? 0.03 : 0.5);
        expect.soft(varied, `${name}: saha boş veya tek renk`).toBe(true);
        if (mode === "yayin" && name === "00-baslangic") {
          await attachReferenceComparison(page, info, "Yayın", png, [13, 113, 1133, 402]);
        }
        if (mode === "yayin" && name === "01-ilk-sut") {
          const broadcastCalls = Number(await field.getAttribute("data-character-draw-calls"));
          expect(broadcastCalls).toBeGreaterThan(0);
          await info.attach("Maç – Yayın", { body: png, contentType: "image/png" });
          await player.getByText("Yayın ayarları", { exact: true }).click();
          await player.getByRole("button", { name: "Sinematik", exact: true }).click();
          await player.getByRole("checkbox", { name: "Oyuncu arkası" }).check();
          await expect(player).toHaveAttribute("data-camera-mode", "cinematic");
          await player.getByText("Yayın ayarları", { exact: true }).click();
          await field.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
          await expect(field).toHaveAttribute("data-camera-moving", "false", { timeout: 30_000 });
          const behind = await field.screenshot({ path: info.outputPath("oyuncu-arkasi.png") });
          expect((await pixelHealth(page, behind)).varied).toBe(true);
          await info.attach("Maç – Oyuncu arkası", { body: behind, contentType: "image/png" });
          const behindCalls = Number(await field.getAttribute("data-character-draw-calls"));
          expect(behindCalls).toBeGreaterThan(0);
          const callsPath = info.outputPath("karakter-cizim-cagrilari.json");
          await writeFile(callsPath, JSON.stringify({ yayin: broadcastCalls, oyuncuArkasi: behindCalls }, null, 2) + "\n");
          await info.attach("Karakter çizim çağrıları", { path: callsPath, contentType: "application/json" });
          await player.getByText("Yayın ayarları", { exact: true }).click();
          await player.getByRole("checkbox", { name: "Oyuncu arkası" }).uncheck();
          await player.getByRole("button", { name: "Yayın", exact: true }).click();
          await player.getByText("Yayın ayarları", { exact: true }).click();
        }
      });
    }

    if (mode === "yayin") {
      await slider.focus();
      await slider.press("Home");
      for (const [angle, label] of [["taktik", "Taktik"], ["kus-bakisi", "Kuş bakışı"],
        ["kale-arkasi", "Kale arkası"], ["sinematik", "Sinematik"]]) {
        await player.getByText("Yayın ayarları", { exact: true }).click();
        await player.getByRole("button", { name: label, exact: true }).click();
        await player.getByText("Yayın ayarları", { exact: true }).click();
        await field.evaluate(() => new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }));
        await expect(field).toHaveAttribute("data-camera-moving", "false", { timeout: 30_000 });
        const png = await field.screenshot({ path: info.outputPath(`yayin-${angle}.png`) });
        await info.attach(label, { body: png, contentType: "image/png" });
        if (angle === "kus-bakisi") await attachReferenceComparison(page, info, label, png, [1164, 114, 495, 301]);
        const { blackRatio, varied } = await pixelHealth(page, png);
        expect.soft(blackRatio, `${label}: saf siyah piksel oranı`).toBeLessThanOrEqual(0.03);
        expect.soft(varied, `${label}: saha boş veya tek renk`).toBe(true);
      }
      await player.getByRole("combobox", { name: "Seyirci yoğunluğu" }).selectOption("empty");
      await expect(player.getByRole("combobox", { name: "Seyirci yoğunluğu" })).toHaveValue("empty");
    }
  });
}
