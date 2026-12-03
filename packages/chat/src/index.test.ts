import { describe, expect, it } from "vitest";
import { filterProfanity, mentions, rateLimit, validateMessage } from "./index";

describe("validateMessage", () => {
  it("boş ve yalnızca boşluk içeren mesajları reddeder", () => {
    expect(validateMessage("")).toEqual({ ok: false, message: "Mesaj boş olamaz." });
    expect(validateMessage(" \t\n").ok).toBe(false);
  });

  it("yalnızca görünmez karakterlerden oluşan mesajı reddeder, emojileri bozmaz", () => {
    for (const invisible of ["​​", "⁠", "﻿ ", "‍‌", "ㅤ", "⠀"]) {
      expect(validateMessage(invisible)).toEqual({ ok: false, message: "Mesaj boş olamaz." });
    }
    expect(validateMessage("​gol!").ok).toBe(true);
    expect(validateMessage("Cup").ok).toBe(true);
    expect(validateMessage("👨‍👩‍👧").ok).toBe(true);
  });

  it("1 ve 280 karakteri kabul eder, 281 karakteri reddeder", () => {
    expect(validateMessage("!").ok).toBe(true);
    expect(validateMessage("⚽🙂".repeat(140)).ok).toBe(true);
    expect(validateMessage("⚽🙂".repeat(140) + " ").ok).toBe(false);
  });

  it("aynı harfin art arda en fazla dokuz tekrarına izin verir", () => {
    expect(validateMessage("ş".repeat(9)).ok).toBe(true);
    expect(validateMessage("Şş".repeat(5)).ok).toBe(false);
    expect(validateMessage("s\u0327".repeat(10)).ok).toBe(false);
    expect(validateMessage("!".repeat(10)).ok).toBe(true);
  });
});

describe("filterProfanity", () => {
  it("Türkçe harf, büyük harf ve rakam varyasyonlarını sansürler", () => {
    expect(filterProfanity("SİKTİR, ŞIKTIR! 0R0SPU. PİC")).toBe("***, ***! ***. ***");
    expect(filterProfanity("go\u0308t")).toBe("***");
  });

  it("masum kelimeleri ve özgün yazımlarını korur", () => {
    const text = "SİKKE, bisiklet, götür, piçenek, sıklık, G0T_7";
    expect(filterProfanity(text)).toBe(text);
  });
});

describe("rateLimit", () => {
  const now = 50_000;
  const history = [
    { text: "Bir", sentAt: now - 10_000 },
    { text: "İki", sentAt: now - 5_000 },
    { text: "Üç", sentAt: now - 1 },
    { text: "Dört", sentAt: now },
  ];

  it("10 saniye içinde üçüncü mesaja izin verir, dördüncüyü reddeder", () => {
    expect(rateLimit([], now).ok).toBe(true);
    expect(rateLimit(history, now).ok).toBe(true);
    const extra = { text: "Sıfır", sentAt: now - 9_999 };
    expect(rateLimit([history[0]!, extra, ...history.slice(1)], now).ok).toBe(false);
  });

  it("önceki mesaj eski olsa da art arda tekrarı reddeder", () => {
    expect(rateLimit([
      { text: "Şut", sentAt: 0 },
      { text: " S\u0327ut ", sentAt: now },
    ], now).ok).toBe(false);
  });

  it("görünmez karakter eklenmiş aynı mesajı da tekrar sayar", () => {
    expect(rateLimit([
      { text: "selam", sentAt: now - 60_000 },
      { text: "selam​", sentAt: now },
    ], now)).toEqual({ ok: false, message: "Aynı mesajı art arda gönderemezsin." });
    expect(rateLimit([
      { text: "⁠gol ", sentAt: now - 60_000 },
      { text: "gol﻿", sentAt: now },
    ], now).ok).toBe(false);
  });

  it("araya farklı bir mesaj girdiğinde tekrar göndermeye izin verir", () => {
    expect(rateLimit([...history.slice(0, 2), { text: "Bir", sentAt: now }], now).ok).toBe(true);
  });
});

describe("mentions", () => {
  it("bilinen adları Türkçe harflerle ve ilk geçiş sırasıyla bulur", () => {
    expect(mentions("@IŞIK, (@Elif_7) @Işık @Bilinmeyen", ["Elif_7", "Işık"])).toEqual([
      "Işık",
      "Elif_7",
    ]);
  });

  it("İngilizce I ile yazılmış adları küçük i ile de bulur", () => {
    expect(mentions("@ibrahim selam", ["Ibrahim"])).toEqual(["Ibrahim"]);
    expect(mentions("@IBRAHIM ve @Işık", ["Işık", "Ibrahim"])).toEqual(["Ibrahim", "Işık"]);
  });

  it("e-postaları ve daha uzun etiketlerin başlangıcını eşleştirmez", () => {
    expect(mentions("ornek@Elif.com @@Elif @Elifler @Elif_2", ["Elif"])).toEqual([]);
  });

  it("ortak başlangıçlı adlarda uzun adı seçer ve noktalı adları bulur", () => {
    expect(mentions("@Ece Kaya, @Ece ve @Ece.K", ["Ece", "Ece Kaya", "Ece.K"])).toEqual([
      "Ece Kaya",
      "Ece",
      "Ece.K",
    ]);
    expect(mentions("@Ece", [])).toEqual([]);
  });
});

describe("masum kelimeler", () => {
  it("şık kelimesini küfür saymaz", () => {
    expect(filterProfanity("Çok şık bir gol")).toBe("Çok şık bir gol");
  });

  it("sık ve şik kelimelerini küfür saymaz, gerçek küfrü yine gizler", () => {
    expect(filterProfanity("Sık sık gol attık, SIK maç, şik pas")).toBe("Sık sık gol attık, SIK maç, şik pas");
    expect(filterProfanity("sik git")).toBe("*** git");
  });
});
