import { describe, expect, it } from "vitest";
import { BONE_NAMES, REGION, REGION_COUNT } from "./dims";
import { createRig } from "./rig";
import { assignPaletteRow, createPaletteAtlas } from "./palette-atlas";
import { ROUGHNESS } from "./materials";

describe("Ortak karakter paleti", () => {
  it("forma renklerini ve pürüzlülüğü ayrı satırlara yazar", () => {
    const colors = { body: "#ffffff", shirt: "#ff0000", shorts: "#000000", socks: "#000000", boots: "#000000" };
    const { atlas, material } = createPaletteAtlas([colors, { ...colors, shirt: "#00ff00" }]);
    const { data } = atlas.image;
    // Satır genişliği: bölge renkleri + K-2 baskı bayrakları sütunu.
    const width = REGION_COUNT + 1;
    expect(atlas.image.width).toBe(width);
    const first = REGION.torso * 4;
    const second = (width + REGION.torso) * 4;
    expect(Array.from(data.slice(first, first + 3))).toEqual([1, 0, 0]);
    expect(Array.from(data.slice(second, second + 3))).toEqual([0, 1, 0]);
    expect(data[second + 3]).toBeCloseTo(ROUGHNESS.cloth);
    atlas.dispose();
    material.dispose();
  });

  it("iskelet güncellemesi palet satırını değiştirmez", () => {
    const { skeleton } = createRig();
    assignPaletteRow(skeleton, 32);
    skeleton.update();
    expect(skeleton.boneMatrices[BONE_NAMES.length * 16]).toBe(32);
    skeleton.dispose();
  });
});
