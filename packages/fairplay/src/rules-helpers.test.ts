import { describe, expect, it } from "vitest";
import { byScore, money, type FairplayFlag } from "./rules";

const flag = (kind: FairplayFlag["kind"], score: number): FairplayFlag => ({ kind, score, message: "", clubIds: [] });

describe("fair play yardımcıları", () => {
  it("parayı Türkçe binlik ayırıcıyla, yuvarlayarak ve AS ile yazar", () => {
    expect(money(1_250_000)).toBe("1.250.000 AS");
    expect(money(999.6)).toBe("1.000 AS");
    expect(money(0)).toBe("0 AS");
  });

  it("şüpheleri puana göre azalan, eşitlikte türe göre sıralar", () => {
    const sorted = byScore([flag("shared-device", 40), flag("self-raise", 90), flag("quick-buyback", 40)]);
    expect(sorted.map(({ kind, score }) => `${kind}:${score}`))
      .toEqual(["self-raise:90", "quick-buyback:40", "shared-device:40"]);
  });
});
