import { DEMO_SCRIPT } from "@futballion/match-script";
import { CanvasTexture, InstancedMesh, LatheGeometry, Matrix4, Scene } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { describe, expect, it, vi } from "vitest";
import { createFigureBatches, type FigureActor } from "./batches";
import { figureGeometry } from "./geometry";
import { shirtAtlas } from "./shirt-atlas";

const theme = { charcoal: "#0e0f14", silver: "#c9d1d9" };
const actors: FigureActor[] = DEMO_SCRIPT.players.slice(0, 22).map((player) => ({
  id: player.id, number: player.number, name: player.name, role: player.role === "GK" ? "goalkeeper" : "player",
  color: DEMO_SCRIPT[player.side].primaryColor, secondary: DEMO_SCRIPT[player.side].secondaryColor,
}));
actors.push({ id: "hakem", role: "referee", color: "", secondary: "" });

describe("Figür çizimi", () => {
  it("22 oyuncuyu ve hakemi yüksek kalitede en çok 20 çizimde toplar", () => {
    const batch = createFigureBatches(actors, false, theme);
    const scene = new Scene();
    scene.add(...batch.meshes);
    const meshes = scene.children.filter((object) => object instanceof InstancedMesh);
    expect(meshes.length).toBeLessThanOrEqual(20);
    expect(meshes.every(({ instanceColor, castShadow }) => instanceColor !== null && castShadow)).toBe(true);
    expect(new Set(meshes.map(({ geometry }) => geometry)).size).toBe(meshes.length);
    const limbs = meshes.find(({ geometry }) => geometry instanceof LatheGeometry && geometry.hasAttribute("figureRoughness"))!;
    expect(limbs.count).toBeGreaterThan(actors.length * 2);
    const matrix = new Matrix4();
    const placements = actors.map((_, index) => ({ x: index, y: 0, z: 21, yaw: 0 }));
    batch.update(placements);
    limbs.getMatrixAt(0, matrix);
    expect(matrix.elements[14]).toBeGreaterThan(20);
    const before = matrix.clone();
    placements[0].x = 4;
    batch.update(placements);
    limbs.getMatrixAt(0, matrix);
    expect(matrix.elements[12] - before.elements[12]).toBeCloseTo(4);
    batch.dispose();
  });

  it("düşük kalitede altı radyal bölüm kullanır ve eski figürden az üçgen çizer", () => {
    const high = figureGeometry("limb", false) as LatheGeometry;
    const low = figureGeometry("limb", true) as LatheGeometry;
    expect(high.parameters.segments).toBeGreaterThanOrEqual(12);
    expect(low.parameters.segments).toBeLessThanOrEqual(6);
    const batch = createFigureBatches(actors, true, theme);
    const triangles = batch.meshes.reduce((sum, { geometry, count }) =>
      sum + (geometry.index?.count ?? geometry.attributes.position.count) * count / 3, 0);
    const box = new RoundedBoxGeometry(1, 1, 1, 1, 0.38);
    const oldTriangles = (box.attributes.position.count / 3) * 19 * (actors.length - 1);
    expect(triangles).toBeLessThan(oldTriangles);
    expect(batch.meshes.every(({ castShadow }) => !castShadow)).toBe(true);
    batch.dispose();
    box.dispose();
  });

  it.each([false, true])("numaraları aynı atlasa basar (düşük kalite: %s)", (low) => {
    const fillText = vi.fn();
    const canvas = { getContext: () => ({ fillText, strokeText: vi.fn() }) } as unknown as HTMLCanvasElement;
    const atlas = shirtAtlas(canvas, [{ number: 18, name: "ışık" }, { number: 22 }], low, theme.silver, theme.charcoal)!;
    expect(atlas.texture).toBeInstanceOf(CanvasTexture);
    expect([...atlas.offsets]).toEqual([0, 0, 0.5, 0]);
    expect(fillText.mock.calls.filter(([text]) => text === "18").map(([, x]) => x)).toEqual([64, 187]);
    expect(fillText.mock.calls.filter(([text]) => text === "IŞIK")).toHaveLength(low ? 0 : 1);
    atlas.texture.dispose();
  });
});
