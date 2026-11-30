import { describe, expect, it, vi } from "vitest";
import { MIDFIELD } from "../../scene/geometry";
import { advertisingAtlas, paintAdvertisingAtlas } from "./advertising";
import { benches, boards, GRASS_MARGIN, grassRunoff, perimeterBounds, pitchClearance, tunnelBounds, TUNNEL_FRONT, TUNNEL_TARGET } from "./layout";

describe("Saha çevresi", () => {
  it("nesneleri çizgilerden en az üç metre uzağa yerleştirir", () => {
    for (const bounds of perimeterBounds) expect(pitchClearance(bounds)).toBeGreaterThanOrEqual(3);
    expect(GRASS_MARGIN).toBe(5);
    for (const strip of grassRunoff) expect(pitchClearance(strip)).toBe(0);
    expect(TUNNEL_TARGET[0]).toBe(MIDFIELD);
    expect(pitchClearance(tunnelBounds)).toBeCloseTo(-TUNNEL_FRONT - 0.01);
    expect(TUNNEL_TARGET[2]).toBeLessThan(TUNNEL_FRONT);
    expect(TUNNEL_TARGET[2]).toBeGreaterThan(tunnelBounds.at[2] - tunnelBounds.size[2] / 2);
    expect(benches.map(({ x }) => x - MIDFIELD)).toEqual([-10, 10]);
    for (const { z, seats } of benches) {
      expect(z).toBeLessThan(-3);
      expect(seats.filter(({ role }) => role === "coach")).toHaveLength(1);
      expect(seats.filter(({ role }) => role === "substitute")).toHaveLength(8);
    }
    expect(boards.filter(({ at: [x, , z] }) => z < 0 && Math.abs(x - MIDFIELD) < 16)).toHaveLength(0);
  });

  it("renk, yazı, doku ve kaydırma ayarlarını atlas satırlarına belirlenimli yazar", () => {
    const colors = { charcoal: "#0e0f14", silver: "#c9d1d9", lime: "#a6ff4d" };
    const texture = {} as CanvasImageSource;
    const ads = [{ text: "FUTBALLION" }, {
      text: "Yıldızspor", background: "#0b3d2e", foreground: "#a6ff4d", accent: "#1f7a4e", scroll: true, texture,
    }];
    const tiles = advertisingAtlas(colors, ads);
    expect(tiles).toEqual(advertisingAtlas(colors, ads));
    expect(tiles.map(({ v, height, speed }) => [v, height, speed])).toEqual([[0.5, 0.5, 0], [0, 0.5, 0.16]]);
    const paints: unknown[][] = [];
    const context = {
      fillStyle: "",
      fillRect(...args: number[]) { paints.push([this.fillStyle, ...args]); },
      fillText(message: string, ...args: number[]) { paints.push([this.fillStyle, message, ...args]); },
      drawImage: vi.fn(),
    };
    paintAdvertisingAtlas(context as unknown as CanvasRenderingContext2D, tiles, "");
    expect(context.drawImage).toHaveBeenCalledWith(texture, 0, 64, 512, 64);
    expect(paints).toEqual([
      ["#0e0f14", 0, 0, 512, 64], ["#c9d1d9", "FUTBALLION", 226, 34, 420], ["#a6ff4d", "///", 464, 34, 62],
      ["#0b3d2e", 0, 64, 512, 64], ["#a6ff4d", "Yıldızspor", 226, 98, 420], ["#1f7a4e", "///", 464, 98, 62],
    ]);
  });
});
