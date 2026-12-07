import { describe, expect, it } from "vitest";
import { ANKLE_Y } from "./dims";
import { footTarget, STRIDE, type StepFrame } from "./foot-lock";

const frame = (distance: number, x = 0): StepFrame =>
  ({ distance, offset: 0, direction: 0, speed: 4, facing: 0, x, y: 0 });

describe("oyuncu adımları", () => {
  it("yere basan ayak yerde durur ve basma noktasını kaydeder", () => {
    const { target, plant } = footTarget(frame(0), "l");
    expect(plant).toBeDefined();
    expect(target.y).toBe(ANKLE_Y);
    expect(target.x).toBe(plant?.x);
    expect(target.z).toBe(plant?.z);
  });

  it("oyuncu ilerlerken aynı adımda basan ayak yerinden kaymaz", () => {
    const first = footTarget(frame(0), "l");
    const later = footTarget(frame(0.3 * STRIDE, 0.42), "l", first.plant);
    expect(later.plant).toBe(first.plant);
    expect(later.target.x).toBe(first.target.x);
    expect(later.target.z).toBe(first.target.z);
  });

  it("havadaki ayak kalkar, basma noktası olmaz; iki ayak yarım adım arayla basar", () => {
    const swing = footTarget(frame(0.25 * STRIDE), "r");
    expect(swing.plant).toBeUndefined();
    expect(swing.target.y).toBeGreaterThan(ANKLE_Y);
    expect(footTarget(frame(0.5 * STRIDE), "r").plant).toBeDefined();
  });
});
