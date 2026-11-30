import { describe, expect, it } from "vitest";
import { loginEmail, usernameToEmail, validateSignIn, validateSignUp } from "./validation";

const valid = { username: "Ada_1.fc", password: "Şifre123", confirmPassword: "Şifre123" };

describe("üyelik doğrulaması", () => {
  it.each([" Ada ", "a".repeat(20), "0_1.fc"])("geçerli adı kabul eder (%s)", (username) => {
    expect(validateSignUp({ ...valid, username })).toEqual({});
  });

  it.each(["ab", "a".repeat(21), "a b", "ada-fc", "ada@example.com", "ADMIN", "destek", "Futballion"])(
    "geçersiz adı reddeder (%s)", (username) => {
      expect(validateSignUp({ ...valid, username })).toHaveProperty("username");
    },
  );

  it("Türkçe harf için karşılığını gösterir", () => {
    expect(validateSignUp({ ...valid, username: "Şahin" }).username).toContain("Ş yerine s");
    expect(validateSignUp({ ...valid, username: "İnci" }).username).toContain("İ yerine i");
  });

  it.each(["abc1234", "abcdefgh", "12345678"])("şifre kuralını uygular (%s)", (password) => {
    expect(validateSignUp({ ...valid, password, confirmPassword: password })).toHaveProperty("password");
  });

  it.each(["", "Farklı123", " Şifre123 "])("şifre tekrarını doğrular (%s)", (confirmPassword) => {
    expect(validateSignUp({ ...valid, confirmPassword })).toHaveProperty("confirmPassword");
  });

  it("eski hesapların e-postasını ve boşluklu şifresini kabul eder", () => {
    expect(validateSignIn({ username: " eski@example.com ", password: " a " })).toEqual({});
    expect(loginEmail(" eski@example.com ")).toBe("eski@example.com");
  });

  it("kullanıcı adını küçük harfli iç e-postaya dönüştürür", () => {
    expect(usernameToEmail(" ADA_1.FC ")).toBe("ada_1.fc@uye.futballion.invalid");
    expect(loginEmail(" ADA_1.FC ")).toBe(usernameToEmail("ada_1.fc"));
  });
});
