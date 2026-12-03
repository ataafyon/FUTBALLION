import { describe, expect, it } from "vitest";
import { penaltyOrder } from "./set-pieces";
import type { SimulationPlayer } from "./tactics";

const player = (id: string, position: SimulationPlayer["position"], finishing: number, decisions = finishing): SimulationPlayer =>
  ({ id, name: id, position, rating: 50, attributes: { finishing, decisions } });

describe("penaltı sırası", () => {
  it("en iyi penaltıcılar önce, kaleci en sonda atar", () => {
    const keeper = player("kaleci", "GK", 99);
    const order = penaltyOrder([keeper, player("orta", "MF", 60), player("forvet", "FW", 90), player("defans", "DF", 40)]);
    expect(order.map(({ id }) => id)).toEqual(["forvet", "orta", "defans", "kaleci"]);
  });

  it("bitiricilik kararlardan daha çok sayılır", () => {
    const order = penaltyOrder([player("karar", "MF", 50, 90), player("bitirici", "FW", 90, 50)]);
    expect(order.map(({ id }) => id)).toEqual(["bitirici", "karar"]);
  });

  it("eşit güçte oyuncuları kimliğe göre sıralar ve girdiyi değiştirmez", () => {
    const lineup = [player("c", "FW", 70), player("a", "MF", 70), player("b", "DF", 70)];
    const copy = [...lineup];
    expect(penaltyOrder(lineup).map(({ id }) => id)).toEqual(["a", "b", "c"]);
    expect(lineup).toEqual(copy);
  });

  it("boş kadroda boş liste verir", () => {
    expect(penaltyOrder([])).toEqual([]);
  });
});
