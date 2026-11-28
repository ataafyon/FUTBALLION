import { describe, expect, it } from "vitest";
import { authErrorMessage } from "./errors";

describe("authErrorMessage", () => {
  it.each([
    ["invalid_credentials", "E-posta adresi veya şifre yanlış."],
    ["email_not_confirmed", "Giriş yapmadan önce e-posta adresini doğrula."],
    ["over_request_rate_limit", "Çok fazla deneme yaptın. Biraz bekleyip tekrar dene."],
    ["over_email_send_rate_limit", "Çok fazla deneme yaptın. Biraz bekleyip tekrar dene."],
    ["weak_password", "Daha güçlü bir şifre seç."],
    ["email_address_invalid", "Geçerli bir e-posta adresi gir."],
    ["unknown_code", "İşlem tamamlanamadı. Lütfen tekrar dene."],
    [undefined, "İşlem tamamlanamadı. Lütfen tekrar dene."],
  ])("%s kodu için Türkçe mesaj döner", (code, message) => {
    expect(authErrorMessage(code)).toBe(message);
  });
});
