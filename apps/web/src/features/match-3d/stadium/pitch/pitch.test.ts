import { Buffer } from "node:buffer";
import { inPenaltyArea, PITCH_CENTER } from "@futballion/match-script";
import { Color, ShaderLib } from "three";
import { describe, expect, it } from "vitest";
import { toScenePosition } from "../../scene/geometry";
import { createGrassMaterial } from "./GrassMaterial";
import { generateGrass, grassTextureSize, mowingPatterns } from "./grass";
import { pitchMarkings } from "./PitchMarkings";

describe("saha yüzeyi", () => {
  it("sınırları ve çizgi ölçülerini metre cinsinden gölgelendiriciye aktarır", () => {
    const material = createGrassMaterial({ green: "#1F7A4E", silver: "#C9D1D9" }, 8, "vertical", 8);
    const shader = { ...ShaderLib.standard, uniforms: { ...ShaderLib.standard.uniforms } };
    material.onBeforeCompile(shader as Parameters<typeof material.onBeforeCompile>[0], null!);
    const [, , maxZ] = toScenePosition({ x: 105, y: 68 });
    const [maxX] = toScenePosition({ x: 105, y: 68 });
    const penaltyCorner = inPenaltyArea({ x: 105, y: 68 }, "home");
    const dimensions = {
      halfLength: maxX, halfWidth: maxZ, lineWidth: 0.12, circleRadius: 9.15,
      penaltyDepth: penaltyCorner.x, penaltyHalfWidth: penaltyCorner.y - PITCH_CENTER.y,
      goalAreaDepth: 5.5, goalAreaHalfWidth: 9.16, penaltySpot: 11, cornerRadius: 1, spotRadius: 0.12,
    };
    for (const [name, value] of Object.entries(dimensions)) {
      expect(shader.fragmentShader).toContain(`const float ${name} = ${value.toFixed(3)};`);
    }
    expect(pitchMarkings.halfLength * 2).toBe(105);
    expect(pitchMarkings.halfWidth * 2).toBe(68);
    expect(shader.uniforms.pitchPaint.value).toEqual(new Color("#C9D1D9"));
    expect(shader.fragmentShader).toContain("fwidth(distanceToPaint)");
    expect(material.metalness).toBe(0);
    expect(material.roughness).toBeCloseTo(0.9);
    expect(material.map?.anisotropy).toBe(8);
    expect(material.normalMap?.anisotropy).toBe(8);
    material.map?.dispose();
    material.normalMap?.dispose();
    material.dispose();
  });

  it("altı farklı desenin renk ve normal haritalarını tekrar üretir", () => {
    const signatures = new Set<string>();
    for (const pattern of mowingPatterns) {
      const first = generateGrass(64, pattern);
      const second = generateGrass(64, pattern);
      expect(Buffer.compare(first.color, second.color)).toBe(0);
      expect(Buffer.compare(first.normal, second.normal)).toBe(0);
      expect(first.color).toHaveLength(64 * 64 * 4);
      expect(first.normal).toHaveLength(first.color.length);
      signatures.add(first.color.filter((_, index) => index % 4 === 3).join(","));
    }
    expect(signatures.size).toBe(6);
    expect(grassTextureSize(false)).toBe(2048);
    expect(grassTextureSize(true)).toBe(4096);
  });
});
