import { describe, expect, it } from "vitest";
import { classifySetPiece, resolveSetPiece } from "./set-pieces";
import type { SimulationPlayer } from "./tactics";

const attacker: SimulationPlayer = { id: "a", name: "Hücumcu", position: "FW", rating: 50 };
const keeper: SimulationPlayer = { id: "g", name: "Kaleci", position: "GK", rating: 50 };

describe("duran toplar", () => {
  it("faulün yerine göre penaltı veya serbest vuruş verir, korneri ayrı üretir", () => {
    expect(classifySetPiece(0.05, 0.09)).toBe("penalty");
    expect(classifySetPiece(0.05, 0.1)).toBe("free_kick");
    expect(classifySetPiece(0.2, 0)).toBe("corner");
    expect(classifySetPiece(0.5, 0)).toBeUndefined();
  });

  it("kornerde orta ve hava topu becerilerine göre farklı oyuncuları seçer", () => {
    const crosser: SimulationPlayer = {
      ...attacker, id: "c", position: "MF", attributes: { crossing: 90 },
    };
    const header: SimulationPlayer = {
      ...attacker, id: "h", position: "DF", attributes: { heading: 90 },
    };
    expect(resolveSetPiece("corner", [attacker, crosser, header], [keeper], 0.42, 0.21))
      .toEqual({ takerId: "c", scorerId: "h" });
    expect(resolveSetPiece("corner", [attacker, header], [keeper], 0.42, 0.21)?.scorerId)
      .toBeUndefined();
  });

  it("serbest vuruşta şut gücü şut ihtimalini, bitiricilik gol ihtimalini artırır", () => {
    const specialist = { ...attacker, attributes: { shotPower: 90, finishing: 90 } };
    expect(resolveSetPiece("free_kick", [attacker], [keeper], 0.4, 0.16)?.scorerId).toBeUndefined();
    expect(resolveSetPiece("free_kick", [attacker], [keeper], 0.3, 0.2)?.scorerId).toBeUndefined();
    expect(resolveSetPiece("free_kick", [specialist], [keeper], 0.4, 0.2)?.scorerId).toBe(attacker.id);
  });

  it("eşit güçte penaltı eşiği %75, iyi kaleci eşiği düşürür, iyi vuruş yükseltir", () => {
    const strongKeeper = { ...keeper, attributes: { reflexes: 90, goalkeeperPositioning: 90 } };
    const specialist = { ...attacker, attributes: { finishing: 90, decisions: 90 } };
    expect(resolveSetPiece("penalty", [attacker], [keeper], 0, 0.74)?.scorerId).toBe(attacker.id);
    expect(resolveSetPiece("penalty", [attacker], [keeper], 0, 0.75)?.scorerId).toBeUndefined();
    expect(resolveSetPiece("penalty", [attacker], [strongKeeper], 0, 0.74)?.scorerId).toBeUndefined();
    expect(resolveSetPiece("penalty", [specialist], [keeper], 0, 0.8)?.scorerId).toBe(attacker.id);
    expect(resolveSetPiece("penalty", [], [keeper], 0, 0)).toBeUndefined();
  });
});
