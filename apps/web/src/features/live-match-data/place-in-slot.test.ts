import { FORMATION_SLOTS } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { zonePoint } from "../live-match/lib/zones";
import { placeInSlot } from "./lineups";

const player = (side: "home" | "away") => ({ id: `${side}-1`, side, number: 9, name: "Kaya" });

describe("canlı maç diziliş yeri", () => {
  it("oyuncuya dizilişteki yerin rolünü, hattını ve saha noktasını verir", () => {
    const slot = FORMATION_SLOTS["4-3-3"][10];
    const placed = placeInSlot(player("home"), "4-3-3", 10);
    expect(placed).toMatchObject({ id: "home-1", number: 9, name: "Kaya", slotRole: slot.role, home: zonePoint(slot.zone, "home") });
    expect(placed.role).toBe("FW");
  });

  it("ilk yer kaleciye aittir", () => {
    const placed = placeInSlot(player("away"), "4-4-2", 0);
    expect(placed.slotRole).toBe("GK");
    expect(placed.role).toBe("GK");
  });

  it("deplasman takımını sahanın öbür yarısına ayna olarak yerleştirir", () => {
    const at = (side: "home" | "away", index: number) => placeInSlot(player(side), "4-4-2", index).home;
    const middle = at("home", 0).x + at("away", 0).x;
    expect(at("home", 5).x + at("away", 5).x).toBeCloseTo(middle);
    expect(at("home", 5).y + at("away", 5).y).toBeCloseTo(at("home", 0).y + at("away", 0).y);
    expect(at("home", 5).x).not.toBe(at("away", 5).x);
  });
});
