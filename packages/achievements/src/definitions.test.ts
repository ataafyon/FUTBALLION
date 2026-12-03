import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "./definitions";

describe("rozet tanımları", () => {
  it("kimlikler ve adlar tekrar etmez", () => {
    expect(new Set(ACHIEVEMENTS.map(({ id }) => id)).size).toBe(ACHIEVEMENTS.length);
    expect(new Set(ACHIEVEMENTS.map(({ name }) => name)).size).toBe(ACHIEVEMENTS.length);
  });

  it("kimlik ve simge küçük harfli, tireyle ayrılmış", () => {
    for (const { id, icon } of ACHIEVEMENTS) {
      expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(icon).toMatch(/^[a-z]+(-[a-z]+)*$/);
    }
  });

  it("nadirlik yalnızca bronz, gümüş veya altın olur ve her nadirlikten rozet var", () => {
    const rarities = new Set<string>(ACHIEVEMENTS.map(({ rarity }) => rarity));
    expect([...rarities].sort()).toEqual(["altın", "bronz", "gümüş"]);
  });

  it("ad ve açıklama dolu; açıklama nokta ile biter", () => {
    for (const { name, description } of ACHIEVEMENTS) {
      expect(name.trim()).toBe(name);
      expect(name.length).toBeGreaterThan(0);
      expect(description).toMatch(/^\S.*\.$/);
    }
  });
});
