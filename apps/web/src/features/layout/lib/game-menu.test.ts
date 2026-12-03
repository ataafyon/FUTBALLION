import { describe, expect, it } from "vitest";
import { GAME_HOME_HREF, getGameMenu, getMobileMenu } from "./game-menu";

const menuGroups = getGameMenu(true);

describe("Oyun menüsü", () => {
  it("logo oyunun ana ekranına, menünün ilk bağlantısına gider", () => {
    expect(GAME_HOME_HREF).toBe("/kulup");
    expect(menuGroups[0]?.items[0]?.href).toBe(GAME_HOME_HREF);
  });

  it("yönetici menüsündeki bağlantıları tek kaynaktan sağlar", () => {
    expect(menuGroups.map(({ label, items }) => [label, items.map(({ href }) => href)])).toEqual([
      ["Ana", ["/kulup", "/kadro", "/taktik", "/fikstur", "/mac/canli", "/puan-durumu"]],
      ["Maç", ["/mac/izle", "/mac", "/dostluk", "/mac/3d-demo", "/mac/3d-demo/figur"]],
      ["Yönetim", ["/antrenman", "/tesisler", "/akademi", "/transfer"]],
      ["Lig", ["/kupa", "/haberler", "/istatistik", "/karsilastir", "/rozetler", "/sezon-sonu", "/dunya"]],
      ["Yönetici", ["/yonetim/uyeler", "/yonetim/dunyalar"]],
    ]);
  });

  it("üyelik başvuruları bağlantısını yalnızca yöneticiye gösterir", () => {
    const links = (isAdmin: boolean) => getGameMenu(isAdmin).flatMap(({ items }) => items.map(({ href }) => href));
    expect(links(true)).toContain("/yonetim/uyeler");
    expect(links(false)).not.toContain("/yonetim/uyeler");
    expect(getMobileMenu(getGameMenu(true)).moreGroups.at(-1)?.label).toBe("Yönetici");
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
