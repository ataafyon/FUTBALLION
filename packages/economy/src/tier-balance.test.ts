import { describe, expect, it } from "vitest";
import { ECONOMY_BALANCE, tierBalance } from "./balance";

describe("lig ekonomisi", () => {
  it("ilk üç lig kendi değerlerini kullanır", () => {
    expect(tierBalance(1)).toBe(ECONOMY_BALANCE.tiers[1]);
    expect(tierBalance(2)).toBe(ECONOMY_BALANCE.tiers[2]);
    expect(tierBalance(3)).toBe(ECONOMY_BALANCE.tiers[3]);
  });

  it("3. Lig'in altındaki ligler 3. Lig değerlerini kullanır", () => {
    expect(tierBalance(4)).toBe(ECONOMY_BALANCE.tiers[3]);
    expect(tierBalance(12)).toBe(ECONOMY_BALANCE.tiers[3]);
  });

  it("küsuratlı veya 1'den küçük lig numarasını sınıra çeker", () => {
    expect(tierBalance(2.9)).toBe(ECONOMY_BALANCE.tiers[2]);
    expect(tierBalance(0)).toBe(ECONOMY_BALANCE.tiers[1]);
    expect(tierBalance(-3)).toBe(ECONOMY_BALANCE.tiers[1]);
  });

  it("üst ligde gelir ve ödüller daha yüksektir", () => {
    const [first, second, third] = [tierBalance(1), tierBalance(2), tierBalance(3)];
    expect(first.tvShare).toBeGreaterThan(second.tvShare);
    expect(second.tvShare).toBeGreaterThan(third.tvShare);
    expect(first.lastPlacePrize).toBeGreaterThan(second.lastPlacePrize);
    expect(second.lastPlacePrize).toBeGreaterThan(third.lastPlacePrize);
  });
});
