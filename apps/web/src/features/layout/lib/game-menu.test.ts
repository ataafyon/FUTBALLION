import { describe, expect, it } from "vitest";
import { getMobileMenu, menuGroups } from "./game-menu";

describe("Oyun menüsü", () => {
  it("mevcut sayfaları masaüstü gruplarına sıralar", () => {
    expect(menuGroups.map(({ label, items }) => [label, items.map(({ href }) => href)])).toEqual([
      ["Ana", ["/kulup", "/kadro", "/taktik", "/mac/canli", "/fikstur", "/puan-durumu"]],
      ["Maç", ["/mac/izle", "/mac", "/mac/3d-demo", "/mac/3d-demo/figur"]],
      ["Yönetim", ["/antrenman", "/tesisler", "/transfer"]],
      ["Lig", ["/haberler", "/istatistik", "/karsilastir", "/rozetler", "/sezon-sonu", "/dunya"]],
    ]);
  });

  it("ilk dört ana bağlantıyı alt çubuğa, kalanları gruplarıyla panele koyar", () => {
    const { shortcuts, moreGroups } = getMobileMenu(menuGroups);

    expect(shortcuts.map(({ href }) => href)).toEqual(["/kulup", "/kadro", "/taktik", "/mac/canli"]);
    expect(moreGroups.map(({ label }) => label)).toEqual(["Ana", "Maç", "Yönetim", "Lig"]);
    expect(moreGroups[0]?.items.map(({ href }) => href)).toEqual(["/fikstur", "/puan-durumu"]);
  });

  it("panelde boş grupları göstermez", () => {
    const [main, match] = menuGroups;
    const { moreGroups } = getMobileMenu([
      { ...main, items: main.items.slice(0, 4) },
      match,
      { label: "Boş", items: [] },
    ]);

    expect(moreGroups).toEqual([match]);
  });
});
