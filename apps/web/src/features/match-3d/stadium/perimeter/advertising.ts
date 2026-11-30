export type Advertisement = {
  text: string;
  background?: string;
  foreground?: string;
  accent?: string;
  scroll?: boolean;
  texture?: CanvasImageSource;
};

type Palette = { charcoal: string; silver: string; lime: string };
export const TILE_WIDTH = 512;
export const TILE_HEIGHT = 64;

export function advertisingAtlas(palette: Palette, ads: readonly Advertisement[] = []) {
  const entries = ads.length ? ads.slice(0, 16) : [{ text: "FUTBALLION" }];
  return entries.map((ad, row) => ({
    text: ad.text,
    background: ad.background ?? palette.charcoal,
    foreground: ad.foreground ?? palette.silver,
    accent: ad.accent ?? palette.lime,
    texture: ad.texture,
    top: row * TILE_HEIGHT,
    v: 1 - (row + 1) / entries.length,
    height: 1 / entries.length,
    speed: ad.scroll ? 0.16 : 0,
  }));
}

export function paintAdvertisingAtlas(
  context: CanvasRenderingContext2D, tiles: ReturnType<typeof advertisingAtlas>, font: string,
) {
  context.font = `italic 800 42px ${font || "sans-serif"}`;
  context.textBaseline = "middle";
  context.textAlign = "center";
  for (const tile of tiles) {
    context.fillStyle = tile.background;
    context.fillRect(0, tile.top, TILE_WIDTH, TILE_HEIGHT);
    if (tile.texture) context.drawImage(tile.texture, 0, tile.top, TILE_WIDTH, TILE_HEIGHT);
    context.fillStyle = tile.foreground;
    context.fillText(tile.text, 226, tile.top + 34, 420);
    context.fillStyle = tile.accent;
    context.fillText("///", 464, tile.top + 34, 62);
  }
}
