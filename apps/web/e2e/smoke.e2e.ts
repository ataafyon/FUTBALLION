import { expect, test } from "@playwright/test";

test("Ana sayfada kayıt ol bağlantısı görünür", async ({ page }) => {
  await page.goto("/");

  const registerLink = page.getByRole("link", { name: "KAYIT OL", exact: true });
  await expect(registerLink).toBeVisible();
  await expect(registerLink).toHaveAttribute("href", "/kayit");
});

test("Misafir kulüp kurar ve kadrosunda 25 oyuncu görür", async ({ page }) => {
  const clubName = "Gümüş Kuyruk FK";
  await page.goto("/");
  await page.getByRole("link", { name: /giriş yapmadan dene/ }).click();
  await page.getByRole("link", { name: /kulübünü kur/i }).click();
  await expect(page).toHaveURL("/kulup-kur");

  await page.getByRole("textbox", { name: "Kulüp adı", exact: true }).fill(clubName);
  await page.getByRole("button", { name: /^devam$/i }).click();
  await page.getByRole("button", { name: "Hızlı doldur", exact: true }).click();
  await page.getByRole("button", { name: /^devam$/i }).click();
  await page.getByRole("button", { name: /^kulübü kur$/i }).click();
  await page.getByRole("link", { name: "Kadroma git", exact: true }).click();

  await expect(page).toHaveURL("/kadro");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: clubName, exact: true })).toBeVisible();
  await expect(main.getByRole("listitem")).toHaveCount(25);
});

const menuPages = [
  { name: "Kulüp", path: "/kulup" },
  { name: "Kadro", path: "/kadro" },
  { name: "Taktik", path: "/taktik" },
  { name: "Fikstür", path: "/fikstur" },
  { name: "Puan Durumu", path: "/puan-durumu" },
  { name: "Transfer", path: "/transfer" },
  { name: "Tesisler", path: "/tesisler" },
] as const;

test("Oyun menüsündeki yedi sayfa hatasız açılır", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  // İlk menü tıklaması da farklı bir sayfaya gitmeli.
  await page.goto("/tesisler");
  const menu = page.getByRole("navigation", { name: "Oyun menüsü" });
  const main = page.getByRole("main");

  await expect(menu.getByRole("link")).toHaveCount(menuPages.length);
  for (const { name, path } of menuPages) {
    await test.step(`${name} sayfasını aç`, async () => {
      const link = menu.getByRole("link", { name, exact: true });
      await link.click();
      await expect(page).toHaveURL(path);
      await expect(link).toHaveAttribute("aria-current", "page");
      await expect(main.getByRole("heading", { name, level: 1, exact: true })).toBeVisible();
      expect(pageErrors).toEqual([]);
    });
  }
});
