import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import { rim, rowAt, rowCount, roofHeight, sections, standBays, standPoint, tierBreak, type Point } from "./layout";

function surface() {
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  return {
    quad(a: Point, b: Point, c: Point, d: Point, color: Color, repeats = 1) {
      positions.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (let i = 0; i < 6; i++) colors.push(color.r, color.g, color.b);
      uvs.push(0, 0, repeats, 0, repeats, 1, 0, 0, repeats, 1, 0, 1);
    },
    geometry() {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
      geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
      geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
      geometry.computeVertexNormals();
      return geometry;
    },
  };
}

export function standSurfaces(charcoal: string, silver: string, lime: string, rows = rowCount) {
  const concrete = surface();
  const banner = surface();
  const navy = new Color("#202e47");
  const tread = new Color("#38455b");
  const riser = new Color(charcoal).lerp(navy, 0.42);
  const aisle = tread.clone().lerp(new Color(silver), 0.28);
  const rail = new Color(silver).multiplyScalar(0.65);
  const accent = new Color(lime);
  for (const section of sections) {
    const point = (s: number, d: number, y: number) => standPoint(section.index, s, d, y);
    const band = (target: ReturnType<typeof surface>, a: number, b: number,
      d: number, bottom: number, top: number, color: Color, repeats?: number) =>
      target.quad(point(a, d, bottom), point(b, d, bottom), point(b, d, top), point(a, d, top), color, repeats);
    for (let row = 0; row < rows; row++) {
      const { depth, height } = rowAt(row);
      const previous = rowAt(row - 1);
      for (const [start, end] of standBays(section, row < 4)) {
        const split = end - Math.min(0.22 * (end - start), 1.25 / section.length);
        for (const [a, b, color] of [[start, split, tread], [split, end, aisle]] as const) {
          concrete.quad(point(a, depth, height), point(b, depth, height),
            point(b, depth + 0.94, height), point(a, depth + 0.94, height), color);
          band(concrete, a, b, depth, row === 0 ? 0 : previous.height, height, riser);
        }
        if (row > 0 && row !== tierBreak) {
          const mid = (previous.height + height) / 2;
          band(concrete, split, end, depth - 0.32, previous.height, mid, aisle);
          concrete.quad(point(split, depth - 0.32, mid), point(end, depth - 0.32, mid),
            point(end, depth, mid), point(split, depth, mid), aisle);
        }
        if (row === tierBreak) {
          band(banner, start, end, depth - 0.02, height - 1.05, height - 0.16, navy,
            Math.max(1, Math.round(section.length * (end - start) / 9)));
          band(concrete, start, end, depth - 0.025, height - 0.12, height - 0.05, accent);
          band(concrete, start, end, depth, height + 0.64, height + 0.71, rail);
          band(concrete, start, start + 0.006, depth, height, height + 0.7, rail);
        }
      }
      if (row === tierBreak) {
        const landing = previous.depth + 0.94;
        concrete.quad(point(0, landing, previous.height), point(1, landing, previous.height),
          point(1, depth, previous.height), point(0, depth, previous.height), tread);
      }
    }
  }
  return { concrete: concrete.geometry(), banner: banner.geometry() };
}

export function roofSurfaces(charcoal: string, silver: string, lime: string, scale = 1) {
  const panels = surface();
  const lights = surface();
  const navy = new Color("#25344d");
  const edge = new Color(charcoal).lerp(navy, 0.55);
  const beam = navy.clone().lerp(new Color(silver), 0.39);
  const white = new Color(silver).lerp(new Color("#ffffff"), 0.75);
  const accent = new Color(lime).multiplyScalar(0.7);
  const top = rim(22 * scale, roofHeight + 3);
  const lip = rim(8, roofHeight);
  for (const { index, length } of sections) {
    const next = (index + 1) % sections.length;
    panels.quad(lip[index], lip[next], top[next], top[index], navy);
    const point = (s: number, d: number, y: number) => standPoint(index, s, d, y);
    panels.quad(lip[index], lip[next], point(1, 8, roofHeight - 0.35),
      point(0, 8, roofHeight - 0.35), edge);
    const bays = Math.max(1, Math.ceil(length / 12));
    for (let i = 0; i < bays; i++) {
      const mid = (i + 0.5) / bays;
      const start = i / bays;
      const width = 0.17 / length;
      panels.quad(point(start, 8, roofHeight - 0.18), point(start + width, 8, roofHeight - 0.18),
        point(start + width, 22 * scale, roofHeight + 2.82), point(start, 22 * scale, roofHeight + 2.82), beam);
      panels.quad(point(start, 8, roofHeight - 0.36), point(start + width, 8, roofHeight - 0.36),
        point((i + 1) / bays, 22 * scale, roofHeight + 2.82), point((i + 1) / bays - width, 22 * scale, roofHeight + 2.82), beam);
      for (let lamp = 0; lamp < 10; lamp++) {
        const a = mid + (lamp % 5 - 2.5) * 0.70 / length;
        const y = roofHeight - 0.72 - Math.floor(lamp / 5) * 0.40;
        lights.quad(point(a, 8, y), point(a + 0.54 / length, 8, y),
          point(a + 0.54 / length, 8.22, y + 0.32), point(a, 8.22, y + 0.32), white);
      }
      lights.quad(point(start, 14, roofHeight + 0.95), point(start + width * 2, 14, roofHeight + 0.95),
        point(start + width * 2, 16, roofHeight + 1.38), point(start, 16, roofHeight + 1.38), accent);
    }
  }
  return { panels: panels.geometry(), lights: lights.geometry() };
}
