import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { APPEARANCE_OPTIONS } from "../../team-builder/lib/quick-fill";
import { PlayerAvatar } from "../PlayerAvatar";
import { FACES, HAIR_COLORS, HAIR_STYLES, pickOption, SHOES, SKIN_TONES } from "./options";

describe("seçenek sayıları", () => {
  it("sihirbazdaki APPEARANCE_OPTIONS ile aynı", () => {
    expect(SKIN_TONES).toHaveLength(APPEARANCE_OPTIONS.skinTone);
    expect(HAIR_STYLES).toHaveLength(APPEARANCE_OPTIONS.hairStyle);
    expect(HAIR_COLORS).toHaveLength(APPEARANCE_OPTIONS.hairColor);
    expect(FACES).toHaveLength(APPEARANCE_OPTIONS.face);
    expect(SHOES).toHaveLength(6);
  });

  it("aralık dışı sayıyı döngüye sokar", () => {
    expect(pickOption(["a", "b", "c"], 4)).toBe("b");
    expect(pickOption(["a", "b", "c"], -1)).toBe("c");
    expect(pickOption(["a", "b", "c"], Number.NaN)).toBe("a");
  });
});

function render(props: Parameters<typeof PlayerAvatar>[0]): string {
  return renderToStaticMarkup(createElement(PlayerAvatar, props));
}

describe("PlayerAvatar", () => {
  const kit = { primary: "#123456", secondary: "#abcdef" };

  it("tüm ten × saç modeli × saç rengi × yüz kombinasyonları hatasız çizilir", () => {
    let count = 0;
    for (let skinTone = 0; skinTone < SKIN_TONES.length; skinTone++)
      for (let hairStyle = 0; hairStyle < HAIR_STYLES.length; hairStyle++)
        for (let hairColor = 0; hairColor < HAIR_COLORS.length; hairColor++)
          for (let face = 0; face < FACES.length; face++) {
            const svg = render({ appearance: { skinTone, hairStyle, hairColor, face }, kit });
            expect(svg.startsWith("<svg")).toBe(true);
            expect(svg).not.toMatch(/undefined|NaN/);
            count++;
          }
    expect(count).toBe(6 * 8 * 6 * 6);
  });

  it("her ayakkabı rengi çizilir; forma kulüp renklerini kullanır", () => {
    for (let shoe = 0; shoe < SHOES.length; shoe++) {
      const svg = render({ appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 }, kit, shoe });
      expect(svg).toContain(SHOES[shoe]!.value);
      expect(svg).toContain(kit.primary);
      expect(svg).toContain(kit.secondary);
    }
  });

  it("foto varsa çizilen yüz yerine foto gösterilir", () => {
    const photo = "data:image/jpeg;base64,AAAA";
    const svg = render({ appearance: { skinTone: 2, hairStyle: 3, hairColor: 1, face: 1 }, kit, photo });
    expect(svg).toContain(photo);
    expect(svg).toContain("<image");
  });

  it("baş görünümünde bacak ve ayakkabı yok, forma numarası yalnızca tam boyda", () => {
    const appearance = { skinTone: 0, hairStyle: 1, hairColor: 0, face: 0 };
    const head = render({ appearance, kit, shoe: 3, variant: "head", shirtNumber: 9 });
    const full = render({ appearance, kit, shoe: 3, shirtNumber: 9 });
    expect(head).not.toContain(SHOES[3]!.value);
    expect(head).not.toContain(">9<");
    expect(full).toContain(">9<");
  });
});
