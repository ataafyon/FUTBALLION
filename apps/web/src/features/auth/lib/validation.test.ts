import { describe, expect, it } from "vitest";
import { validateSignIn, validateSignUp } from "./validation";

const valid = {
  displayName: "Yıldız",
  email: "menajer@example.com",
  password: "Şifre123",
  confirmPassword: "Şifre123",
};

describe("validateSignIn", () => {
  it("e-posta ve şifrenin çevresindeki boşlukları yok sayar", () => {
    expect(validateSignIn({ email: " menajer@example.com ", password: " a " })).toEqual({});
  });

  it.each(["", "a@b", "a b@example.com", "a@@example.com"])("geçersiz e-postayı reddeder (%s)", (email) => {
    expect(validateSignIn({ email, password: "a" })).toHaveProperty("email");
  });

  it("boş şifreyi reddeder", () => {
    expect(validateSignIn({ email: valid.email, password: "" })).toHaveProperty("password");
  });

  it("şifreyi kırpmaz: boşluklar şifrenin parçasıdır", () => {
    expect(validateSignUp({ ...valid, password: " Şifre123 ", confirmPassword: "Şifre123" })).toHaveProperty(
      "confirmPassword",
    );
  });
});

describe("validateSignUp", () => {
  it.each([" Ada ", "a".repeat(20)])("geçerli menajer adını kabul eder (%s)", (displayName) => {
    expect(validateSignUp({ ...valid, displayName })).toEqual({});
  });

  it.each([" ab ", "a".repeat(21)])("sınır dışı menajer adını reddeder (%s)", (displayName) => {
    expect(validateSignUp({ ...valid, displayName })).toHaveProperty("displayName");
  });

  it.each(["abc1234", "abcdefgh", "12345678"])("şifre kuralını uygular (%s)", (password) => {
    expect(validateSignUp({ ...valid, password, confirmPassword: password })).toHaveProperty("password");
  });

  it.each([" ", "Farklı123"])("eksik veya eşleşmeyen şifre tekrarını reddeder (%s)", (confirmPassword) => {
    expect(validateSignUp({ ...valid, confirmPassword })).toHaveProperty("confirmPassword");
  });
});
