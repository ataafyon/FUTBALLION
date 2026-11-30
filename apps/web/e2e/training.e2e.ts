import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { createViteServer } from "vitest/node";

let server: Awaited<ReturnType<typeof createViteServer>>;
const feature = "/src/features/training";

test.beforeAll(async () => {
  server = await createViteServer({
    configFile: false,
    cacheDir: "test-results/.training-vite",
    esbuild: { jsx: "automatic" },
    server: { host: "127.0.0.1", port: 0 },
    resolve: {
      alias: { "./lib/actions": resolve(`.${feature}/testing/calendar-fixture.ts`) },
      dedupe: ["@futballion/shared", "react", "react-dom"],
    },
    optimizeDeps: { include: ["react", "react-dom/client", "next/link"] },
  });
  await server.listen();
});

test.afterAll(async () => {
  await server?.close();
});

test("seansı ekler ve düzenler, maç saatini gösterir", async ({ page }) => {
  const url = server.resolvedUrls!.local[0];
  // Next, bağlantı bileşeninin ortam değişkenlerini kendi derlemesinde tanımlar.
  await page.addInitScript(() => Object.assign(globalThis, { process: { env: {} } }));
  await page.clock.setFixedTime(new Date("2030-01-07T12:00:00+03:00"));
  const dialogs: string[] = [];
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  page.on("dialog", async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  await page.goto(new URL(`.${feature}/testing/index.html`, url).href);
  const addSession = page.getByRole("button", { name: "Seans ekle" });
  try {
    await expect(addSession).toBeVisible();
  } catch (error) {
    throw errors[0] ?? error;
  }
  await addSession.click();
  await expect(page.getByText("Isınma 13:30", { exact: false })).toBeVisible();
  await page.getByLabel("Tarih").fill("2030-01-08");
  await page.getByLabel("Saat").selectOption("14:00");
  await page.getByLabel("Deniz Kaya").check();
  await page.getByRole("button", { name: "Kaydet" }).click();
  await page.getByRole("button", { name: "Düzenle" }).click();
  await expect(page.getByLabel("Deniz Kaya")).toBeChecked();
  await page.getByLabel("Süre").selectOption("120");
  await page.getByRole("button", { name: "Kaydet" }).click();

  await expect(page.getByText("14:00–16:00", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Düzenle" })).toHaveCount(1);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByText(/çakışma|öneri|uygun saat/i)).toHaveCount(0);
  expect(dialogs).toEqual([]);
  expect(errors).toEqual([]);
});
