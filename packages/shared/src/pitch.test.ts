import { describe, expect, it } from "vitest";
import {
  defaultRoleForPosition, FORMATIONS, FORMATION_SLOTS, mirrorZone, PITCH_BANDS,
  PITCH_LANES, POSITIONS, roleFit, roleLine, ROLES, zoneDistance, type Role, type Zone,
} from "./index";

describe("diziliş yerleri", () => {
  const opposite: Partial<Record<Role, Role>> = {
    LB: "RB", RB: "LB", LWB: "RWB", RWB: "LWB",
    LM: "RM", RM: "LM", LW: "RW", RW: "LW",
  };

  it.each(FORMATIONS)("%s dizilişinde 11 ayrı ve simetrik yer, başta tek kaleci vardır", (formation) => {
    const slots = FORMATION_SLOTS[formation];
    expect(slots).toHaveLength(11);
    expect(slots.filter(({ role }) => role === "GK")).toEqual([{ role: "GK", zone: { band: 0, lane: 2 } }]);
    expect(slots[0]).toEqual({ role: "GK", zone: { band: 0, lane: 2 } });
    expect(new Set(slots.map(({ zone }) => zone.band * PITCH_LANES + zone.lane)).size).toBe(11);
    for (const { role, zone: { band, lane } } of slots) {
      expect(slots).toContainEqual({
        role: opposite[role] ?? role,
        zone: { band, lane: PITCH_LANES - 1 - lane },
      });
    }
  });

  it("4-3-3 için tasarım belgesindeki bölgeleri kullanır", () => {
    expect(FORMATION_SLOTS["4-3-3"]).toEqual(expect.arrayContaining([
      { role: "CB", zone: { band: 1, lane: 1 } },
      { role: "CB", zone: { band: 1, lane: 3 } },
      { role: "LW", zone: { band: 4, lane: 0 } },
      { role: "ST", zone: { band: 5, lane: 2 } },
    ]));
  });
});

describe("rol uyumu", () => {
  it("eski hatları kendi varsayılan rollerine eşler", () => {
    const roles = POSITIONS.map(defaultRoleForPosition);
    expect(roles).toEqual(["GK", "CB", "CM", "ST"]);
    expect(roles.map(roleLine)).toEqual(POSITIONS);
  });

  it.each(ROLES)("%s kendi yerinde tam uyumludur", (role) => {
    expect(roleFit(role, role)).toBe(1);
  });

  it.each<[Role, Role, number]>([
    ["LB", "LWB", 0.9], ["RB", "RWB", 0.9], ["CM", "DM", 0.9],
    ["CM", "AM", 0.9], ["LM", "LW", 0.9], ["RM", "RW", 0.9], ["AM", "ST", 0.9],
    ["LB", "RB", 0.85], ["LWB", "RWB", 0.85], ["LM", "RM", 0.85], ["LW", "RW", 0.85],
    ["CB", "DM", 0.7], ["CM", "ST", 0.7], ["CB", "LB", 0.7],
    ["CB", "ST", 0.5], ["GK", "ST", 0.3],
  ])("%s ile %s arasındaki uyum iki yönde de %s", (a, b, fit) => {
    expect(roleFit(a, b)).toBe(fit);
    expect(roleFit(b, a)).toBe(fit);
  });
});

describe("saha bölgeleri", () => {
  it("sahanın 30 bölgesinde karşı bölgeyi iki eksende yansıtır", () => {
    expect([PITCH_BANDS, PITCH_LANES]).toEqual([6, 5]);
    for (let band = 0; band < PITCH_BANDS; band++) {
      for (let lane = 0; lane < PITCH_LANES; lane++) {
        const zone = { band, lane } as Zone;
        const mirrored = mirrorZone(zone);
        expect(mirrored).toEqual({ band: 5 - band, lane: 4 - lane });
        expect(mirrorZone(mirrored)).toEqual(zone);
      }
    }
  });

  it("en büyük eksen farkını kullanır, çapraz komşuları da bir bölge uzakta sayar", () => {
    const origin = { band: 0, lane: 0 } as const;
    expect(zoneDistance(origin, origin)).toBe(0);
    expect(zoneDistance(origin, { band: 1, lane: 1 })).toBe(1);
    expect(zoneDistance({ band: 1, lane: 4 }, origin)).toBe(4);
    expect(zoneDistance(origin, { band: 5, lane: 4 })).toBe(5);
  });
});
