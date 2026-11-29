import { FORMATIONS, FORMATION_SLOTS } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { eventZone, zonePoint } from "./zones";

describe("saha bölgeleri", () => {
  it("30 bölgenin köşelerini ve merkez koridorunu metreye çevirir", () => {
    expect(zonePoint({ band: 0, lane: 0 }, "home")).toEqual({ x: 8.75, y: 6.8 });
    expect(zonePoint({ band: 5, lane: 4 }, "home")).toEqual({ x: 96.25, y: 61.2 });
    expect(zonePoint({ band: 2, lane: 2 }, "home")).toEqual({ x: 43.75, y: 34 });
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
