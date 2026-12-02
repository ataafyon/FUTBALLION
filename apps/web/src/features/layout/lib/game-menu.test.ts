import { describe, expect, it } from "vitest";
import { getGameMenu, getMobileMenu } from "./game-menu";

const menuGroups = getGameMenu(true);

describe("Oyun menüsü", () => {
  it("menüdeki bağlantıları tek kaynaktan sağlar", () => {
    expect(menuGroups.map(({ label, items }) => [label, items.map(({ href }) => href)])).toEqual([
      ["Ana", ["/kulup", "/kadro", "/taktik", "/fikstur", "/mac/canli", "/puan-durumu"]],
      ["Maç", ["/mac/izle", "/mac", "/dostluk", "/mac/3d-demo", "/mac/3d-demo/figur"]],
      ["Yönetim", ["/antrenman", "/tesisler", "/akademi", "/transfer"]],
      ["Lig", ["/haberler", "/istatistik", "/karsilastir", "/rozetler", "/sezon-sonu", "/dunya"]],
      ["Yönetici", ["/yonetim/uyeler"]],
    ]);
  });

  it.each([
    { isAdmin: false, matchLinks: ["/mac", "/dostluk"] },
    { isAdmin: true, matchLinks: ["/mac/izle", "/mac", "/dostluk", "/mac/3d-demo", "/mac/3d-demo/figur"] },
  ])("Daha fazla panelinde bağlantıları yetkiye göre gösterir ($isAdmin)", ({ isAdmin, matchLinks }) => {
    const groups = getGameMenu(isAdmin);
    const { moreGroups } = getMobileMenu(groups);
    expect(moreGroups.find(({ label }) => label === "Maç")?.items.map(({ href }) => href)).toEqual(matchLinks);
    expect(moreGroups.some(({ items }) => items.some(({ href }) => href === "/yonetim/uyeler"))).toBe(isAdmin);
  });

  it("ilk dört ana bağlantıyı alt çubuğa, kalanları gruplarıyla panele koyar", () => {
    const { shortcuts, moreGroups } = getMobileMenu(menuGroups);

    expect(shortcuts.map(({ href }) => href)).toEqual(["/kulup", "/kadro", "/taktik", "/fikstur"]);
    expect(moreGroups.map(({ label }) => label)).toEqual(["Ana", "Maç", "Yönetim", "Lig", "Yönetici"]);
    expect(moreGroups[0]?.items.map(({ href }) => href)).toEqual(["/mac/canli", "/puan-durumu"]);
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
