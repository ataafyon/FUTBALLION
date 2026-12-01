import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";

const adminUsername = process.env.E2E_MEMBERSHIP_ADMIN_USERNAME;
const adminPassword = process.env.E2E_MEMBERSHIP_ADMIN_PASSWORD;

test("yeni üye yönetici onayından sonra kulüp kurabilir", async ({ page, browser }) => {
  if (!adminUsername || !adminPassword) {
    test.skip(true, "Yerel Supabase için test yöneticisi bilgileri gerekli.");
    return;
  }
  const username = `uye_${randomBytes(6).toString("hex")}`;
  const password = randomBytes(12).toString("hex") + "a1";

  await page.goto("/kayit");
  await expect(page.getByLabel("E-posta")).toHaveCount(0);
  await page.getByLabel("Kullanıcı adı").fill(username);
  await page.getByLabel("Şifre", { exact: true }).fill(password);
  await page.getByLabel("Şifre tekrar").fill(password);
  await page.getByRole("button", { name: "Üye ol" }).click();
  await expect(page).toHaveURL(/\/onay-bekleniyor$/);
  await expect(page.getByText(/uye\.futballion\.invalid/)).toHaveCount(0);

  await page.getByRole("link", { name: "Giriş yap" }).click();
  await page.getByLabel("Kullanıcı adı").fill(username);
  await page.getByLabel("Şifre", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByRole("alert")).toHaveText("Üyeliğin henüz onaylanmadı.");

  const admin = await browser.newPage({ baseURL: test.info().project.use.baseURL });
  try {
    await admin.goto("/giris");
    await admin.getByLabel("Kullanıcı adı").fill(adminUsername);
    await admin.getByLabel("Şifre", { exact: true }).fill(adminPassword);
    await admin.getByRole("button", { name: "Giriş yap" }).click();
    await expect(admin).toHaveURL(/\/kulup(?:-kur)?$/);
    await admin.goto("/yonetim/uyeler");
    const application = admin.getByRole("listitem").filter({ hasText: username });
    await application.getByRole("button", { name: "Onayla" }).click();
    await expect(application).toHaveCount(0);
  } finally {
    await admin.close();
  }

  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page).toHaveURL(/\/kulup-kur$/);
  const restricted = await page.goto("/yonetim/uyeler");
  expect(restricted?.status()).toBe(404);
});
