import { describe, expect, it } from "vitest";
import { withSuffix, type GrammaticalCase } from "./suffix";

// [isim, ilgi (-in), belirtme (-i), yönelme (-e), bulunma (-de), ayrılma (-den)]
const CASES: [string, string, string, string, string, string][] = [
  // Kalın ünlü, ünsüzle biten
  ["Şafakspor", "Şafakspor'un", "Şafakspor'u", "Şafakspor'a", "Şafakspor'da", "Şafakspor'dan"],
  // İyelik ekli tamlama: "n" kaynaştırması
  ["Poyraz Gücü", "Poyraz Gücü'nün", "Poyraz Gücü'nü", "Poyraz Gücü'ne", "Poyraz Gücü'nde", "Poyraz Gücü'nden"],
  ["Mavi Dalga İdman Yurdu", "Mavi Dalga İdman Yurdu'nun", "Mavi Dalga İdman Yurdu'nu", "Mavi Dalga İdman Yurdu'na", "Mavi Dalga İdman Yurdu'nda", "Mavi Dalga İdman Yurdu'ndan"],
  // Kısaltma: harf adına göre ("ka")
  ["Lodos SK", "Lodos SK'nın", "Lodos SK'yı", "Lodos SK'ya", "Lodos SK'da", "Lodos SK'dan"],
  ["Kartal FK", "Kartal FK'nın", "Kartal FK'yı", "Kartal FK'ya", "Kartal FK'da", "Kartal FK'dan"],
  // Noktalı kısaltma: nokta okunmaz ("S.K." = "se-ka")
  ["Yıldız S.K.", "Yıldız S.K.'nın", "Yıldız S.K.'yı", "Yıldız S.K.'ya", "Yıldız S.K.'da", "Yıldız S.K.'dan"],
  ["Kartal F.K.", "Kartal F.K.'nın", "Kartal F.K.'yı", "Kartal F.K.'ya", "Kartal F.K.'da", "Kartal F.K.'dan"],
  // İnce ünlü + sert ünsüz (k → te/ten)
  ["Yıldız Gençlik", "Yıldız Gençlik'in", "Yıldız Gençlik'i", "Yıldız Gençlik'e", "Yıldız Gençlik'te", "Yıldız Gençlik'ten"],
  // Ünlüyle biten tek kelime: "y" kaynaştırması
  ["Marmara", "Marmara'nın", "Marmara'yı", "Marmara'ya", "Marmara'da", "Marmara'dan"],
  // İnce yuvarlak ünlü
  ["Gölcük", "Gölcük'ün", "Gölcük'ü", "Gölcük'e", "Gölcük'te", "Gölcük'ten"],
  // Çok kelimeli ama ünsüzle biten: tamlama sayılmaz; p sert ünsüz
  ["Poyraz Ordusu Kulüp", "Poyraz Ordusu Kulüp'ün", "Poyraz Ordusu Kulüp'ü", "Poyraz Ordusu Kulüp'e", "Poyraz Ordusu Kulüp'te", "Poyraz Ordusu Kulüp'ten"],
  ["Lodosspor", "Lodosspor'un", "Lodosspor'u", "Lodosspor'a", "Lodosspor'da", "Lodosspor'dan"],
  // Rakamla biten ad okunuşuna göre ek alır: "yedi", "altı", "altmış", "bin", "yüz"
  ["Kartal 1907", "Kartal 1907'nin", "Kartal 1907'yi", "Kartal 1907'ye", "Kartal 1907'de", "Kartal 1907'den"],
  ["Lodos 06", "Lodos 06'nın", "Lodos 06'yı", "Lodos 06'ya", "Lodos 06'da", "Lodos 06'dan"],
  ["Poyraz 1960", "Poyraz 1960'ın", "Poyraz 1960'ı", "Poyraz 1960'a", "Poyraz 1960'ta", "Poyraz 1960'tan"],
  ["Meltem 2000", "Meltem 2000'in", "Meltem 2000'i", "Meltem 2000'e", "Meltem 2000'de", "Meltem 2000'den"],
  ["Şafak 100", "Şafak 100'ün", "Şafak 100'ü", "Şafak 100'e", "Şafak 100'de", "Şafak 100'den"],
];

const ORDER: GrammaticalCase[] = ["genitive", "accusative", "dative", "locative", "ablative"];

describe("withSuffix", () => {
  for (const [name, ...expected] of CASES) {
    it(`${name} için ekler doğru`, () => {
      expect(ORDER.map((c) => withSuffix(name, c))).toEqual(expected);
    });
  }

  it("baştaki ve sondaki boşlukları atar", () => {
    expect(withSuffix("  Şafakspor ", "dative")).toBe("Şafakspor'a");
  });

  it("büyük harfle yazılmış kelimede de uyum doğru (kısaltma değil)", () => {
    expect(withSuffix("POYRAZ", "accusative")).toBe("POYRAZ'ı");
  });
});
