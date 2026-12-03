import { expect, test } from "@playwright/test";

test("Ana sayfada üyelik bağlantısı görünür", async ({ page }) => {
  await page.goto("/");

  const registerLink = page.getByRole("link", { name: "Üye ol", exact: true });
  await expect(registerLink).toBeVisible();
  await expect(registerLink).toHaveAttribute("href", "/kayit");
});

test("Misafir kulüp kurar ve kadrosunda 25 oyuncu görür", async ({ page }) => {
  const clubName = "Gümüş Kuyruk FK";
  await page.goto("/");
  await page.getByRole("link", { name: /Giriş yapmadan dene/ }).click();
  await expect(page).toHaveURL("/kulup");
  await page.getByRole("main").getByRole("link", { name: "Kulübünü kur", exact: true }).click();
  await expect(page).toHaveURL("/kulup-kur");

  await page.getByRole("textbox", { name: "Kulüp adı", exact: true }).fill(clubName);
  await page.getByRole("button", { name: /^devam$/i }).click();
  await page.getByRole("button", { name: "Hızlı doldur", exact: true }).click();
  await page.getByRole("button", { name: /^devam$/i }).click();
  await page.getByRole("button", { name: /^kulübü kur$/i }).click();
  await page.getByRole("link", { name: "Kadroma git", exact: true }).click();

  await expect(page).toHaveURL("/kadro");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: clubName, level: 1, exact: true })).toBeVisible();
  await expect(main.getByRole("list").getByRole("listitem")).toHaveCount(25);
});

const menuPages = [
  { name: "Kulüp", path: "/kulup" },
  { name: "Kadro", path: "/kadro" },
  { name: "Taktik", path: "/taktik" },
  { name: "Fikstür", path: "/fikstur" },
  { name: "Puan Durumu", path: "/puan-durumu", inMoreMenu: true },
  { name: "Transfer", path: "/transfer", heading: "Transfer pazarı", inMoreMenu: true },
  { name: "Tesisler", path: "/tesisler", inMoreMenu: true },
] as const;

for (const { screen, viewport } of [
  { screen: "Masaüstü", viewport: { width: 1440, height: 900 } },
  { screen: "Mobil", viewport: { width: 375, height: 812 } },
]) {
  test(`${screen} oyun menüsündeki yedi sayfa hatasız açılır`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.setViewportSize(viewport);

    // İlk menü tıklaması da farklı bir sayfaya gitmeli.
    await page.goto("/tesisler");
    const menu = page.getByRole("navigation", { name: "Oyun menüsü", exact: true });
    const moreMenu = page.getByRole("dialog", { name: "Daha fazla", exact: true });
    const main = page.getByRole("main");

    for (const destination of menuPages) {
      const { name, path } = destination;
      const heading = "heading" in destination ? destination.heading : name;
      await test.step(`${name} sayfasını aç`, async () => {
        const opensMoreMenu = "inMoreMenu" in destination;
        if (opensMoreMenu) {
          await menu.getByRole("button", { name: "Daha fazla", exact: true }).click();
          await expect(moreMenu).toBeVisible();
        }

        const link = (opensMoreMenu ? moreMenu : menu).getByRole("link", { name, exact: true });
        await link.click();
        await expect(page).toHaveURL(path);
        if (opensMoreMenu) {
          await expect(moreMenu).toBeHidden();
        } else {
          await expect(link).toHaveAttribute("aria-current", "page");
        }
        await expect(main.getByRole("heading", { name: heading, level: 1, exact: true })).toBeVisible();
        expect(pageErrors).toEqual([]);
      });
    }
  });
}
