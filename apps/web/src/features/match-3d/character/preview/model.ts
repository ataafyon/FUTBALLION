import { CanvasTexture, Float32BufferAttribute, LinearFilter, MeshStandardMaterial, SRGBColorSpace, type BufferGeometry } from "three";
import type { Lod } from "../base-mesh";
import { REGION, REGION_COUNT } from "../dims";
import { colorsFor, createCharacter } from "../factory";
import { regionPalette } from "../materials";
import type { PreviewConfiguration } from "./configuration";

const tile = 128;
const tiles = 4;
const band = REGION_COUNT;
const numberedShorts = REGION_COUNT + 1;

function paintPattern(ctx: CanvasRenderingContext2D, pattern: PreviewConfiguration["kit"]["pattern"], primary: string, secondary: string) {
  ctx.fillStyle = secondary;
  if (pattern === "vertical_stripes") {
    for (let x = 8; x < tile; x += 16) ctx.fillRect(x - 3, 0, 6, tile);
  } else if (pattern === "horizontal_stripes") {
    for (let y = 16; y < tile; y += 22) ctx.fillRect(0, y, tile, 9);
  } else if (pattern === "diagonal_stripes") {
    for (let x = -tile; x < tile; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 12, 0);
      ctx.lineTo(x + 12 + tile, tile);
      ctx.lineTo(x + tile, tile);
      ctx.fill();
    }
  } else if (pattern === "halves") {
    ctx.fillRect(0, 0, tile / 2, tile);
  } else if (pattern === "gradient") {
    const gradient = ctx.createLinearGradient(0, 0, 0, tile);
    gradient.addColorStop(0, primary);
    gradient.addColorStop(1, secondary);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, tile, tile);
  }
}

function kitTexture(geometry: BufferGeometry, config: PreviewConfiguration, palette: ReturnType<typeof regionPalette>) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = tile * tiles;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Forma dokusu oluşturulamadı.");
  const secondary = palette.color[REGION.shorts].getStyle();
  for (let slot = 0; slot <= numberedShorts; slot++) {
    ctx.save();
    ctx.translate((slot % tiles) * tile, Math.floor(slot / tiles) * tile);
    ctx.beginPath();
    ctx.rect(0, 0, tile, tile);
    ctx.clip();
    const region = slot === band ? REGION.sleeve : slot === numberedShorts ? REGION.shortLeg : slot;
    ctx.fillStyle = palette.color[region].getStyle();
    ctx.fillRect(0, 0, tile, tile);
    if (slot === REGION.torso) {
      paintPattern(ctx, config.kit.pattern, palette.color[region].getStyle(), secondary);
    }
    if (region === REGION.sleeve || region === REGION.sock) {
      ctx.fillStyle = palette.color[REGION.torso].getStyle();
      ctx.fillRect(0, region === REGION.sleeve ? tile - 15 : 10, tile, 9);
    }
    if (slot === REGION.torso || slot === numberedShorts) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 32px sans-serif";
      ctx.fillStyle = "#f3f1eb";
      ctx.strokeStyle = "#0e0f14";
      ctx.lineWidth = 2;
      for (const x of slot === REGION.torso ? [2, 64, 126] : [2, 126]) {
        const number = String(config.number ?? "");
        ctx.strokeText(number, x, 76);
        ctx.fillText(number, x, 76);
      }
      if (slot === REGION.torso) {
        ctx.font = "italic bold 16px sans-serif";
        ctx.fillText("F", 112, 41);
      }
    }
    if (slot === band) {
      ctx.fillStyle = "#d4af37";
      ctx.fillRect(0, 48, tile, 25);
    }
    ctx.restore();
  }

  const uv = geometry.getAttribute("uv");
  const regions = geometry.getAttribute("region");
  const positions = geometry.getAttribute("position");
  const offset = (value: number) => (2 + Math.min(1, Math.max(0, value)) * (tile - 4)) / (tile * tiles);
  for (let i = 0; i < uv.count; i++) {
    const region = regions.getX(i);
    const x = positions.getX(i);
    const y = positions.getY(i);
    const slot = region === REGION.sleeve && x > 0 && (config.captain || config.role === "captain") ? band
      : region === REGION.shortLeg && x < 0 ? numberedShorts : region;
    const v = region === REGION.torso ? (1.32 - y) / 0.62
      : region === REGION.sleeve ? (1.29 - y) / 0.27
      : region === REGION.shortLeg ? (0.74 - y) / 0.21
      : region === REGION.sock ? (0.42 - y) / 0.36 : 1 - uv.getY(i);
    uv.setXY(i, (slot % tiles) / tiles + offset(uv.getX(i)), 1 - Math.floor(slot / tiles) / tiles - offset(v));
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

export function createPreviewModel(config: PreviewConfiguration, lod: Lod) {
  const { primary, secondary } = config.kit;
  const base = { ...config, kit: { primary, secondary } };
  const colors = colorsFor(base, { charcoal: "#0e0f14", silver: "#c9d1d9" });
  if (config.goalkeeper) colors.hands = "#f8b361";
  const palette = regionPalette(colors);
  if (config.role === "coach") {
    for (const region of [REGION.arm, REGION.leg]) palette.color[region].set(colors.shorts);
  }
  const material = new MeshStandardMaterial({ roughness: 0.82 });
  const { mesh } = createCharacter(base, lod, material);
  mesh.geometry = mesh.geometry.clone();
  material.map = typeof document === "undefined" ? null : kitTexture(mesh.geometry, config, palette);
  if (!material.map) {
    const region = mesh.geometry.getAttribute("region");
    const colors = Array.from({ length: region.count }, (_, i) => palette.color[region.getX(i)].toArray()).flat();
    mesh.geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
    material.vertexColors = true;
  }
  mesh.geometry.deleteAttribute("region");
  return {
    mesh,
    setWireframe(value: boolean) { material.wireframe = value; },
    dispose() {
      mesh.skeleton.dispose();
      mesh.geometry.dispose();
      material.map?.dispose();
      material.dispose();
    },
  };
}
