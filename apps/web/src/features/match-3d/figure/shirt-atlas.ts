import { CanvasTexture, SRGBColorSpace } from "three";

export interface ShirtPrint {
  number?: number;
  name?: string;
}

const TILE = 256;
export function shirtAtlas(canvas: HTMLCanvasElement, shirts: readonly ShirtPrint[], low: boolean, ink: string, outline: string) {
  if (shirts.length === 0) return;
  const columns = Math.min(8, shirts.length);
  const rows = Math.ceil(shirts.length / columns);
  canvas.width = columns * TILE;
  canvas.height = rows * TILE;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.fillStyle = ink;
  context.strokeStyle = outline;

  const offsets = new Float32Array(shirts.length * 2);
  shirts.forEach(({ number, name }, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    offsets.set([column / columns, 1 - (row + 1) / rows], index * 2);
    if (number === undefined) return;
    const draw = (text: string, x: number, y: number, size: number, width: number) => {
      context.font = `bold ${size}px Arial, sans-serif`;
      context.lineWidth = Math.max(1, size / 15);
      context.strokeText(text, column * TILE + x, row * TILE + y, width);
      context.fillText(text, column * TILE + x, row * TILE + y, width);
    };
    draw(String(number), 64, 108, 66, 66);
    draw(String(number), 187, 97, 27, 30);
    if (!low && name?.trim()) draw(name.trim().toLocaleUpperCase("tr-TR"), 64, 59, 17, 76);
  });

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = low ? 1 : 4;
  return { texture, offsets, tile: [1 / columns, 1 / rows] as const };
}
