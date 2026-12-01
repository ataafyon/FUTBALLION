import { describe, expect, it } from "vitest";
import { guideSections, MATCH_WINDOWS_TEXT } from "./sections";

const section = (id: string) => guideSections.find((item) => item.id === id)!.description;

describe("Nasıl oynanır rehberi", () => {
  it("maç pencerelerini ortak sabitten yazar (GAME_DESIGN §5)", () => {
    expect(MATCH_WINDOWS_TEXT).toBe("10:00–12:00 ve 15:00–17:00");
    expect(section("mac-saatleri")).toContain("10:00–12:00 ve 15:00–17:00");
    expect(section("mac-saatleri")).not.toContain("21:00");
  });

  it("kilidin maçın başlama saatinde olduğunu söyler", () => {
    expect(section("mac-saatleri")).toContain("başlama saatinde kilitlenir");
    expect(section("mac-saatleri")).not.toMatch(/dakika önce kilitlenir/);
  });

  it("maç içi değişikliklerin yalnızca devre arasında yapıldığını anlatır (GEL-14)", () => {
    expect(section("mac-saatleri")).toContain("3 dakikalık devre arasında");
    expect(section("mac-saatleri")).not.toMatch(/maç parçası/);
  });

  it("dünyaya yalnızca sezon başında katılındığını anlatır", () => {
    expect(section("dunya-ve-ligler")).toContain("yalnızca sezon başında");
    expect(section("dunya-ve-ligler")).toContain("bekleme listesine");
  });

  it("kliniğin sakatlık riskini azalttığını ve kondisyon merkezini anlatır", () => {
    expect(section("tesisler")).toContain("Fizik tedavi kliniği sakat oyuncuların daha çabuk iyileşmesini sağlar ve antrenmanda sakatlanma riskini azaltır");
    expect(section("tesisler")).toContain("Kondisyon merkezi maçtan sonra kondisyonun daha hızlı toparlanmasını sağlar");
  });

  it("yeni teklifin en az %5 fazla olması gerektiğini söyler (minimumNextBid)", () => {
    expect(section("acik-artirma")).toContain("en az %5 fazla");
  });
});
