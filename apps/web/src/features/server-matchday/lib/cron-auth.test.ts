import { describe, expect, it } from "vitest";
import { isAuthorizedCronRequest } from "./cron-auth";

describe("cron isteği doğrulama", () => {
  it("doğru Bearer şifresini kabul eder", () => {
    expect(isAuthorizedCronRequest("Bearer gizli-sifre", "gizli-sifre")).toBe(true);
  });

  it("yanlış, eksik, farklı uzunlukta veya önekli olmayan şifreyi reddeder", () => {
    for (const header of ["Bearer gizli-sifrE", "Bearer gizli", "Bearer gizli-sifre-uzun", "gizli-sifre", "", null]) {
      expect(isAuthorizedCronRequest(header, "gizli-sifre")).toBe(false);
    }
  });

  it("sunucuda şifre tanımlı değilse hiçbir isteği kabul etmez", () => {
    expect(isAuthorizedCronRequest("Bearer ", "")).toBe(false);
    expect(isAuthorizedCronRequest("Bearer undefined", undefined)).toBe(false);
  });
});
