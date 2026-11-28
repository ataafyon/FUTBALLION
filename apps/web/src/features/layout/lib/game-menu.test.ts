import { describe, expect, it } from "vitest";
import { getMobileMenu, menuGroups } from "./game-menu";

describe("Oyun menüsü", () => {
  it("mevcut sayfaları masaüstü gruplarına sıralar", () => {
    expect(menuGroups.map(({ label, items }) => [label, items.map(({ href }) => href)])).toEqual([
      ["Ana", ["/kulup", "/kadro", "/taktik", "/fikstur", "/puan-durumu"]],
      ["Yönetim", ["/tesisler", "/transfer"]],
    ]);
  });

  it("ilk dört ana bağlantıyı alt çubuğa, kalanları gruplarıyla panele koyar", () => {
    const { shortcuts, moreGroups } = getMobileMenu(menuGroups);

    expect(shortcuts.map(({ href }) => href)).toEqual(["/kulup", "/kadro", "/taktik", "/fikstur"]);
    expect(moreGroups.map(({ label, items }) => [label, items.map(({ href }) => href)])).toEqual([
      ["Ana", ["/puan-durumu"]],
      ["Yönetim", ["/tesisler", "/transfer"]],
    ]);
  });

  it("panelde boş grupları göstermez", () => {
    const [main, management] = menuGroups;
    const { moreGroups } = getMobileMenu([
      { ...main, items: main.items.slice(0, 4) },
      management,
      { label: "Lig", items: [] },
    ]);

    expect(moreGroups).toEqual([management]);
  });
});
