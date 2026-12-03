import { describe, expect, it } from "vitest";
import { isDemoTestMode } from "./demo-test-mode";
import { normalizeUsername, usernameError } from "./validation";

describe("kullanıcı adı kuralları", () => {
  it("adı boşluksuz ve küçük harfe çevirir", () => {
    expect(normalizeUsername("  Ada_FC ")).toBe("ada_fc");
  });

  it("Türkçe harf yerine hangi harfin yazılacağını söyler", () => {
    expect(usernameError("çınar")).toBe("Kullanıcı adında ç yerine c kullan.");
    expect(usernameError("Şahin")).toBe("Kullanıcı adında Ş yerine s kullan.");
    expect(usernameError("İlker")).toBe("Kullanıcı adında İ yerine i kullan.");
    expect(usernameError("kılıç")).toBe("Kullanıcı adında ı yerine i kullan.");
  });

  it("uzunluk, karakter ve yasak ad kurallarını uygular", () => {
    expect(usernameError("ab")).toBe("Kullanıcı adı 3–20 karakter olmalı.");
    expect(usernameError("a".repeat(21))).toBe("Kullanıcı adı 3–20 karakter olmalı.");
    expect(usernameError("ada-fc")).toBe("Yalnızca a–z, 0–9, alt çizgi ve nokta kullan.");
    expect(usernameError(" Admin ")).toBe("Bu kullanıcı adı kullanılamaz.");
    expect(usernameError("ada.fc_1")).toBeUndefined();
  });
});

describe("demo test modu", () => {
  it("yalnızca Supabase yokken ve ayar 1 iken açıktır", () => {
    expect(isDemoTestMode(false, "1")).toBe(true);
    expect(isDemoTestMode(true, "1")).toBe(false);
    expect(isDemoTestMode(false, "0")).toBe(false);
    expect(isDemoTestMode(false, undefined)).toBe(false);
  });
});
