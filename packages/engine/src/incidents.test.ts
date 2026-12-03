import { describe, expect, it } from "vitest";
import { INCIDENT_EFFECTS, prepareIncidentRisk } from "./incidents";
import type { SimulationPlayer } from "./tactics";

const player: SimulationPlayer = { id: "p1", name: "Oyuncu", position: "MF", rating: 60, age: 26 };

describe("prepareIncidentRisk", () => {
  it("pres arttıkça kart ve sakatlık riski artar", () => {
    const [low, medium, high] = (["low", "medium", "high"] as const).map((pressing) => prepareIncidentRisk(player, pressing, 100)(1));
    for (const key of ["injury", "red", "yellow", "bookedYellow"] as const) {
      expect(low![key]).toBeLessThan(medium![key]);
      expect(medium![key]).toBeLessThan(high![key]);
    }
    expect(high!.yellow / medium!.yellow).toBeCloseTo(INCIDENT_EFFECTS.pressing.high);
  });

  it("enerjiyi 0–100 arasına sıkıştırır ve yorgunlukla riski artırır", () => {
    const at = (energy: number) => prepareIncidentRisk(player, "medium", energy)(1);
    expect(at(150)).toEqual(at(100));
    expect(at(-10)).toEqual(at(0));
    expect(at(0).yellow).toBeGreaterThan(at(100).yellow);
    expect(at(0).injury).toBeGreaterThan(at(100).injury);
  });

  it("kondisyon verilmezse oyuncunun kondisyonunu, o da yoksa 100'ü kullanır", () => {
    expect(prepareIncidentRisk(player, "medium")(1)).toEqual(prepareIncidentRisk(player, "medium", 100)(1));
    const tired = { ...player, condition: 40 };
    expect(prepareIncidentRisk(tired, "medium")(1)).toEqual(prepareIncidentRisk(player, "medium", 40)(1));
  });

  it("eşikler sıralıdır: sakatlık ≤ kırmızı ≤ sarı kartlıya sarı ≤ sarı", () => {
    for (const pressing of ["low", "medium", "high"] as const) {
      for (const energy of [0, 50, 100]) {
        const risk = prepareIncidentRisk(player, pressing, energy)(1);
        expect(risk.injury).toBeLessThanOrEqual(risk.red);
        expect(risk.red).toBeLessThan(risk.bookedYellow);
        expect(risk.bookedYellow).toBeLessThan(risk.yellow);
      }
    }
  });

  it("sahada geçen süre payı ile orantılıdır; pay 0 ise risk yoktur", () => {
    const risk = prepareIncidentRisk(player, "high", 70);
    expect(risk(0)).toEqual({ injury: 0, red: 0, yellow: 0, bookedYellow: 0 });
    expect(risk(0.5).yellow * 2).toBeCloseTo(risk(1).yellow);
    expect(risk(0.5).injury * 2).toBeCloseTo(risk(1).injury);
  });
});
