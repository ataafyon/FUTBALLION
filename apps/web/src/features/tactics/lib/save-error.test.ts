import { describe, expect, it } from "vitest";
import { tacticSaveErrorMessage } from "./save-error";

describe("taktik kayıt hata mesajı", () => {
  it("veritabanı kural ihlalinin (23514) Türkçe sebebini gösterir", () => {
    const locked = { code: "23514", message: "Maçın başlama saati geldi. Kadro ve taktik maç oynanana kadar kilitli." };
    expect(tacticSaveErrorMessage(locked)).toBe(locked.message);
    expect(tacticSaveErrorMessage({ code: "23514", message: "Sakat veya cezalı oyuncular taktiğe eklenemez." }))
      .toBe("Sakat veya cezalı oyuncular taktiğe eklenemez.");
  });

  it("diğer hatalarda iç ayrıntıyı göstermez, genel mesaj verir", () => {
    for (const error of [
      { code: "42501", message: "permission denied for table tactics" },
      { code: "23514", message: "  " },
      new Error("fetch failed"),
      "bilinmeyen",
      null,
    ]) {
      expect(tacticSaveErrorMessage(error)).toBe("Taktik kaydedilemedi. Tekrar dene.");
    }
  });
});
