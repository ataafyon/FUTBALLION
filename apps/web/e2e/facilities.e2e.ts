import { expect, test } from "@playwright/test";
import { phoneViewports } from "./phone-viewports";

test("Kulübü olmayan menajer dünya bağlantısını görür", async ({ page }) => {
  await page.goto("/tesisler");
  await expect(page.getByRole("link", { name: "Tesisler için bir dünyaya katıl." }))
    .toHaveAttribute("href", "/dunya");
});

for (const { name, viewport } of phoneViewports) {
  test.describe(name, () => {
    test.use({ viewport, isMobile: true, hasTouch: true });

    test("Kampüsten stadyum kartı seçilir ve inşaat başlatılır", async ({ page }) => {
      await page.goto("/tesisler?fixture=campus");

      const campus = page.getByRole("group", { name: "Kulüp kampüsü", exact: true });
      await expect(campus).toBeVisible();
      const stadium = campus.getByRole("button", { name: "Stadyum, seviye 1", exact: true });
      const constructionLabel = stadium.getByText("🏗", { exact: true });
      await expect(constructionLabel).toBeHidden();

      const card = page.getByRole("article").filter({
        has: page.getByRole("heading", { name: "Stadyum", exact: true }),
      });
      const highlight = /\bborder-brand-lime\b/;
      await expect(card).not.toHaveClass(highlight);

      await stadium.tap();
      await expect(stadium).toHaveAttribute("aria-expanded", "true");
      const details = page.getByRole("group", { name: "Stadyum", exact: true });
      await details.getByRole("button", { name: "Geliştir", exact: true }).tap();
      await expect(card).toHaveClass(highlight);
      await expect(card).toBeInViewport();

      const upgrade = card.getByRole("button", { name: "Stadyum tesisini geliştir", exact: true });
      await upgrade.tap();
      await expect(card.getByText("İnşaat sürüyor", { exact: true })).toBeVisible();
      await expect(page.getByText("380.000 AS", { exact: true })).toHaveCount(2);
      await expect(upgrade).toBeDisabled();
      await stadium.scrollIntoViewIfNeeded();
      await expect(constructionLabel).toBeInViewport();
      await expect(constructionLabel).toBeVisible();
    });
  });
}
