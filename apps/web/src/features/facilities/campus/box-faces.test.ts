import { describe, expect, it } from "vitest";
import { boxFaces, flat, points } from "./iso";

describe("izometrik kutu yüzleri", () => {
  it("üst, sol-ön ve sağ-ön yüzlerin köşelerini doğru sırayla verir", () => {
    const faces = boxFaces(1, 2, 3, 4, 0.5, 2);
    expect(faces.top).toBe(points([1, 2, 2.5], [4, 2, 2.5], [4, 6, 2.5], [1, 6, 2.5]));
    expect(faces.left).toBe(points([1, 6, 0.5], [4, 6, 0.5], [4, 6, 2.5], [1, 6, 2.5]));
    expect(faces.right).toBe(points([4, 2, 0.5], [4, 6, 0.5], [4, 6, 2.5], [4, 2, 2.5]));
  });

  it("her yüz dört köşeden oluşur", () => {
    for (const face of Object.values(boxFaces(0, 0, 2, 2, 0, 1))) {
      expect(face.split(" ")).toHaveLength(4);
    }
  });

  it("yüksekliği 0 olan kutunun üstü zemindeki dikdörtgenle aynıdır", () => {
    expect(boxFaces(2, 3, 5, 1, 0, 0).top).toBe(flat(2, 3, 5, 1));
  });
});
