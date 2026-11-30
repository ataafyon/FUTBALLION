import { FORMATIONS, FORMATION_SLOTS } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { eventZone, zonePoint } from "./zones";

describe("saha bölgeleri", () => {
  it("kaleciyi kale önüne, saha oyuncularını kompakt bir dizilişe yerleştirir", () => {
    expect(zonePoint({ band: 0, lane: 2 }, "home")).toEqual({ x: 2, y: 34 });
    expect(zonePoint({ band: 1, lane: 0 }, "home")).toEqual({ x: 23, y: 10 });
    expect(zonePoint({ band: 5, lane: 4 }, "home")).toEqual({ x: 57, y: 58 });
  });

  it.each(FORMATIONS)("%s dizilişinin iki eksenini aynalar", (formation) => {
    for (const { zone } of FORMATION_SLOTS[formation]) {
      const home = zonePoint(zone, "home");
      const away = zonePoint(zone, "away");
      expect(home.x + away.x).toBeCloseTo(105);
      expect(home.y + away.y).toBeCloseTo(68);
    }
  });

  it("eski veya geçersiz olay bölgelerini atlar", () => {
    const event = { minute: 1, type: "chance", teamId: "ev" } as const;
    const invalid = { ...event, zone: { band: 6, lane: 1 } };
    expect(eventZone(event)).toBeUndefined();
    expect(eventZone(invalid)).toBeUndefined();
  });
});
