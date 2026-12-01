import { expect, test } from "@playwright/test";
import { phoneViewports } from "./phone-viewports";

for (const { name, viewport } of phoneViewports) {
  test.describe(name, () => {
    test.use({ viewport, isMobile: true, hasTouch: true });

    test("Kulüp kurma sihirbazı ad, logo ve kadroyla tamamlanır", async ({ page }) => {
      const clubName = "Kızıl Yörünge FK";
      const shortName = "ZYF";
      await page.goto("/kulup-kur");

      await page.getByRole("textbox", { name: "Kulüp adı", exact: true }).fill(clubName);
      await page.getByRole("textbox", { name: "Kısaltma (3 harf)", exact: true }).fill(shortName);

      await expect(page.getByRole("heading", { name: "Logo", exact: true })).toBeVisible();
      const shape = page.getByRole("button", { name: "Yuvarlak", exact: true });
      await shape.tap();
      await expect(shape).toHaveAttribute("aria-pressed", "true");

      const next = page.getByRole("button", { name: "Devam", exact: true });
      await next.tap();
      await expect(page.getByText("0 / 25", { exact: true })).toBeVisible();
      await expect(next).toBeDisabled();
      await page.getByRole("button", { name: "Hızlı doldur", exact: true }).tap();
      await expect(page.getByText("25 / 25", { exact: true })).toBeVisible();
      await next.tap();

      await expect(page.getByRole("heading", { name: clubName, exact: true })).toBeVisible();
      await expect(page.locator("p").and(page.getByText(shortName, { exact: true }))).toBeVisible();
      await expect(page.getByRole("img", { name: `${clubName} logosu`, exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Kulübü kur", exact: true }).tap();
      await expect(page.getByText("Kulübün hazır.", { exact: true })).toBeVisible();
      await expect(page.getByText("Dünyalar sayfasında davet koduyla bir dünyaya katıl.", { exact: true })).toBeVisible();
      const worldsLink = page.getByRole("link", { name: "Dünyalar sayfasına git", exact: true });
      await expect(worldsLink).toBeVisible();
      await expect(worldsLink).toHaveAttribute("href", "/dunya");
    });
  });
}
