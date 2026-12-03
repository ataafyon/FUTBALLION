import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.use({
  storageState: process.env.FUTBALLION_FIGURE_E2E_STORAGE_STATE,
  launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
});

test("Figür çizilir, tel kafes ve iskelet görünümü değişir", async ({ page }, info) => {
  await page.goto("/mac/3d-demo/figur");
  test.skip(!process.env.FUTBALLION_FIGURE_E2E_STORAGE_STATE && new URL(page.url()).pathname === "/giris",
    "Figür önizlemesi onaylı oturum gerektiriyor.");
  await expect(page.getByRole("heading", { name: "Oyuncu figürü" })).toBeVisible();
  const canvas = page.getByTestId("figure-preview").locator("canvas");
  await expect(canvas).toBeVisible();
  await expect.poll(async () => page.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const copy = document.createElement("canvas");
    copy.width = copy.height = 32;
    const context = copy.getContext("2d")!;
    context.drawImage(image, 0, 0, 32, 32);
    const pixels = context.getImageData(0, 0, 32, 32).data;
    return pixels.some((value, i) => i % 4 === 0 && value > 120);
  }, (await canvas.screenshot()).toString("base64"))).toBe(true);

  let previous = await canvas.screenshot();
  for (const label of ["Tel kafes", "İskelet"]) {
    const toggle = page.getByRole("button", { name: label, exact: true });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect.poll(async () => (await canvas.screenshot()).equals(previous)).toBe(false);
    previous = await canvas.screenshot();
    await info.attach(label, { body: previous, contentType: "image/png" });
  }

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "GLB indir" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("oyuncu-figuru.glb");
  const bytes = await readFile(await file.path());
  expect(bytes.toString("ascii", 0, 4)).toBe("glTF");
  const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  expect(gltf.images[0].mimeType).toBe("image/png");
});
