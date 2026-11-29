import { describe, expect, it } from "vitest";
import {
  defaultRoleForPosition, FORMATIONS, FORMATION_SLOTS, mirrorZone, PITCH_BANDS,
  PITCH_LANES, POSITIONS, roleFit, roleLine, ROLE_HOME_ZONE, ROLES, zoneDistance, type Role, type Zone,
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

  it.each(ROLES)("%s kendi rolünde tam uyumludur", (role) => {
    expect(roleFit(role, { role, zone: ROLE_HOME_ZONE[role] })).toBe(1);
  });

  it("stoper sol iç koridordaki stoper yerinde tam uyumludur", () => {
    expect(roleFit("CB", { role: "CB", zone: { band: 1, lane: 1 } })).toBe(1);
  });

  it.each<[Role, Role, number]>([
    ["CM", "DM", 0.87], ["LB", "LWB", 0.87], ["LB", "RB", 0.77],
    ["ST", "LW", 0.77], ["CB", "ST", 0.57], ["LB", "RW", 0.47],
    ["GK", "ST", 0.30],
  ])("%s rolünün %s ana bölgesindeki uyumu %s", (natural, role, fit) => {
    expect(roleFit(natural, { role, zone: ROLE_HOME_ZONE[role] })).toBeCloseTo(fit);
  });

  it("farklı rolde dizilişteki yerin gerçek koridorunu kullanır", () => {
    expect(roleFit("LB", { role: "CB", zone: { band: 1, lane: 1 } })).toBeCloseTo(0.92);
    expect(roleFit("LB", { role: "CB", zone: { band: 1, lane: 3 } })).toBeCloseTo(0.82);
  });

  it("uzaklık arttıkça uyum artmaz ve 0,35'in altına inmez", () => {
    const zones: Zone[] = [
      { band: 4, lane: 0 }, { band: 4, lane: 1 }, { band: 3, lane: 1 },
      { band: 2, lane: 0 }, { band: 0, lane: 2 }, { band: 0, lane: 4 },
    ];
    const fits = zones.map((zone) => roleFit("LW", { role: "CB", zone }));
    expect(fits).toEqual([...fits].sort((a, b) => b - a));
    expect(fits.every((fit) => fit >= 0.35)).toBe(true);
    // Geçerli saha bölgelerinde en büyük uzaklık 6, dolayısıyla en düşük değer 0,37.
    expect(fits.at(-1)).toBeCloseTo(0.37);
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
