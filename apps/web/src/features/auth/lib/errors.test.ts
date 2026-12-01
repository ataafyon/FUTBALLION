import { describe, expect, it } from "vitest";
import { authErrorMessage, signInErrorMessage } from "./errors";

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

describe("signInErrorMessage", () => {
  it.each([
    [{ code: "invalid_credentials", status: 400 }, "Kullanıcı adı veya şifre hatalı."],
    [{ code: "over_request_rate_limit", status: 429 }, "Çok fazla deneme yaptın. Biraz bekleyip tekrar dene."],
    [{ status: 429 }, "Çok fazla deneme yaptın. Biraz bekleyip tekrar dene."],
    [{ status: 0 }, "İşlem tamamlanamadı. Lütfen tekrar dene."],
    [{ code: "unexpected_failure", status: 500 }, "İşlem tamamlanamadı. Lütfen tekrar dene."],
    [{}, "İşlem tamamlanamadı. Lütfen tekrar dene."],
  ])("%o → %s", (error, message) => {
    expect(signInErrorMessage(error)).toBe(message);
  });
});
