import { describe, expect, it } from "vitest";
import {
  browserStorage,
  clearDemoData,
  demoKeys,
  loadManagerName,
  PROFILE_KEY,
  saveManagerName,
  storageKeys,
  validateManagerName,
} from "./profile";

/** Testler için basit, bellekte çalışan Storage. */
function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    keys: () => [...data.keys()],
  };
}

describe("validateManagerName", () => {
  it("3–20 karakteri kabul eder ve boşlukları temizler", () => {
    expect(validateManagerName("  Ali   Yıldız ")).toEqual({ ok: true, name: "Ali Yıldız" });
    expect(validateManagerName("Can")).toEqual({ ok: true, name: "Can" });
    expect(validateManagerName("A".repeat(20))).toMatchObject({ ok: true });
  });

  it("çok kısa ve çok uzun adı reddeder", () => {
    expect(validateManagerName("Al")).toMatchObject({ ok: false });
    expect(validateManagerName("   ")).toMatchObject({ ok: false });
    expect(validateManagerName("A".repeat(21))).toMatchObject({ ok: false });
  });

  it("Türkçe karakterleri tek karakter sayar", () => {
    expect(validateManagerName("Şüİ")).toMatchObject({ ok: true });
  });
});

describe("demo verilerini sıfırlama", () => {
  it("sadece futballion. ile başlayan anahtarları seçer", () => {
    expect(demoKeys(["futballion.club.v1", "baska.uygulama", "futballion.season.v1", "futballionx"])).toEqual([
      "futballion.club.v1",
      "futballion.season.v1",
    ]);
  });

  it("oyun verilerini siler, diğerlerine dokunmaz", () => {
    const storage = memoryStorage({
      "futballion.club.v1": "{}",
      "futballion.season.v1": "{}",
      "tema": "koyu",
    });
    expect(storageKeys(storage)).toHaveLength(3);
    expect(clearDemoData(storage)).toBe(2);
    expect(storage.keys()).toEqual(["tema"]);
  });
});

describe("menajer adını saklama", () => {
  it("kaydeder ve geri okur", () => {
    const storage = memoryStorage();
    saveManagerName(storage, "Ali Yıldız");
    expect(loadManagerName(storage)).toBe("Ali Yıldız");
  });

  it("kayıt yoksa veya bozuksa boş döner", () => {
    expect(loadManagerName(memoryStorage())).toBe("");
    expect(loadManagerName(memoryStorage({ [PROFILE_KEY]: "bozuk{" }))).toBe("");
  });
});

describe("browserStorage", () => {
  it("depo erişilebilirse onu döndürür", () => {
    const storage = { getItem: () => null } as unknown as Storage;
    expect(browserStorage(() => storage)).toBe(storage);
  });

  it("depo engelliyken hata fırlatmak yerine null döner", () => {
    expect(browserStorage(() => { throw new DOMException("engelli", "SecurityError"); })).toBeNull();
  });
});
