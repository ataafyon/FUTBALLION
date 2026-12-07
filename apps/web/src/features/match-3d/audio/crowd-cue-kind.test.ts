import { describe, expect, it } from "vitest";
import { crowdCueDuration, crowdCueKind } from "./timing";

describe("tribün tepkisi", () => {
  it("gol, kaçan şut, kaçan penaltı ve kurtarışta tepki verir", () => {
    for (const kind of ["goal", "miss", "penalty_missed", "save"] as const) {
      expect(crowdCueKind(kind)).toBe(kind);
      expect(crowdCueDuration[kind]).toBeGreaterThan(0);
    }
  });

  it("diğer anlarda tepki vermez", () => {
    for (const kind of ["kickoff", "pass", "shot", "tackle", "foul"] as const) {
      expect(crowdCueKind(kind)).toBeUndefined();
    }
  });

  it("gol tepkisi diğerlerinden uzun sürer", () => {
    expect(crowdCueDuration.goal).toBeGreaterThan(crowdCueDuration.save);
  });
});
