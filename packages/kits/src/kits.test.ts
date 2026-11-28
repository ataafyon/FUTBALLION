import { describe, expect, it } from "vitest";
import { MIN_KIT_DIFFERENCE, PITCH_COLOR, colorDifference, kitColors, numberColor } from "./index";

function team(primaryColor: string, secondaryColor = primaryColor) {
  return { primaryColor, secondaryColor };
}

describe("colorDifference", () => {
  it("aynı rengi ve bilinen ΔE76 değerlerini ölçer", () => {
    expect(colorDifference("#ABCDEF", "#abcdef")).toBe(0);
    expect(colorDifference("#000000", "#ffffff")).toBeCloseTo(100, 3);
    expect(colorDifference("#ff0000", "#00ff00")).toBeCloseTo(170.565, 3);
    expect(colorDifference("#00ff00", "#ff0000")).toBeCloseTo(170.565, 3);
  });
});

describe("kitColors", () => {
  it("DEMO_SCRIPT renkleri birbirinden ayrıldığında ana formaları korur", () => {
    const kits = kitColors(team("#a6ff4d", "#0b3d2e"), team("#e8eef3", "#0e0f14"));
    expect(kits.home).toEqual({ color: "#a6ff4d", numberColor: "#000000" });
    expect(kits.away).toEqual({ color: "#e8eef3", numberColor: "#000000" });
  });

  it("deplasmanın ana rengi ev sahibine çok yakınsa ikinci rengini kullanır", () => {
    const kits = kitColors(team("#ff0000"), team("#f90000", "#0000ff"));
    expect(kits.home.color).toBe("#ff0000");
    expect(kits.away.color).toBe("#0000ff");
  });

  it("deplasmanın iki rengi de çakışırsa beyazı, beyaz da çakışırsa siyahı kullanır", () => {
    expect(kitColors(team("#ff0000"), team("#ff0000", "#f90000")).away.color).toBe("#ffffff");
    expect(kitColors(team("#ffffff"), team("#ffffff", "#f8f8f8")).away.color).toBe("#000000");
  });

  it("çime yakın renkleri her iki takım için değiştirir", () => {
    const kits = kitColors(team("#0b4030", "#ff0000"), team("#0b3c2e", "#0000ff"));
    expect(kits.home.color).toBe("#ff0000");
    expect(kits.away.color).toBe("#0000ff");
  });

  it("dört formayı birbirinden ve çimden ayırır", () => {
    const colors = [PITCH_COLOR, "#ffffff", "#000000", "#ffff00", "#0000ff", "#ff0000", "#777777"];
    for (const home of colors) {
      for (const away of colors) {
        const kits = kitColors(team(home), team(away));
        const shirts = Object.values(kits).map(({ color }) => color);
        const colorsOnPitch = [PITCH_COLOR, ...shirts];
        for (const [index, color] of colorsOnPitch.entries()) {
          for (const other of colorsOnPitch.slice(index + 1)) {
            expect(colorDifference(color, other)).toBeGreaterThanOrEqual(MIN_KIT_DIFFERENCE);
          }
        }
      }
    }
  });
});

describe("numberColor", () => {
  it("göreli parlaklığa göre daha yüksek kontrastı seçer", () => {
    expect(numberColor("#000000")).toBe("#ffffff");
    expect(numberColor("#ffffff")).toBe("#000000");
    expect(numberColor("#757575")).toBe("#ffffff");
    expect(numberColor("#767676")).toBe("#000000");
  });
});
