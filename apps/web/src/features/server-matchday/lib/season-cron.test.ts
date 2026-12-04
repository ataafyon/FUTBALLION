import { describe, expect, it, vi } from "vitest";
import { runSeasonRollover, type SeasonStore } from "./season-cron";

const lastKickoff = new Date("2026-12-20T18:00:00Z");

function store(overrides: Partial<SeasonStore> = {}): SeasonStore & { started: unknown[][] } {
  const started: unknown[][] = [];
  return {
    started,
    worlds: async () => [{ id: "dunya", season: 1 }],
    activeLeagueIds: async () => ["lig-1"],
    leagueMatches: async () => ({ total: 240, played: 240, lastKickoff }),
    nextSeasonLeagues: async () => Array.from({ length: 16 }, (_, index) => ({ clubId: `k${index}`, leagueId: "lig-1" })),
    startNextSeason: async (...args) => { started.push(args); },
    ensureCups: async () => {},
    refillBotSquads: async () => {},
    ...overrides,
  };
}

describe("sezon geçişi", () => {
  it("tüm maçlar oynandıktan 3 saat sonra yeni sezonu 4 gün sonrasına kurar", async () => {
    const fake = store();
    expect(await runSeasonRollover(fake, new Date("2026-12-20T21:00:00Z"))).toBe(1);
    const [worldId, season, fixtures] = fake.started[0] as [string, number, { kickoff_at: string; league_id: string }[]];
    expect([worldId, season]).toEqual(["dunya", 1]);
    expect(fixtures).toHaveLength(240);
    expect(fixtures.every(({ league_id }) => league_id === "lig-1")).toBe(true);
    expect(fixtures.map(({ kickoff_at }) => kickoff_at).sort()[0]!.startsWith("2026-12-24")).toBe(true);
  });

  it("son maçın yayını bitmeden veya oynanmamış maç varken beklemeye devam eder", async () => {
    expect(await runSeasonRollover(store(), new Date("2026-12-20T19:00:00Z"))).toBe(0);
    const unfinished = store({ leagueMatches: async () => ({ total: 240, played: 239, lastKickoff }) });
    expect(await runSeasonRollover(unfinished, new Date("2026-12-21T00:00:00Z"))).toBe(0);
    const twoLeagues = store({ activeLeagueIds: async () => ["lig-1", "lig-2"] });
    expect(await runSeasonRollover(twoLeagues, new Date("2026-12-21T00:00:00Z"))).toBe(0);
  });

  it("bir dünyadaki hata diğer dünyaları durdurmaz", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const fake = store({
      worlds: async () => [{ id: "bozuk", season: 1 }, { id: "dunya", season: 1 }],
      activeLeagueIds: async (id) => { if (id === "bozuk") throw new Error("x"); return ["lig-1"]; },
    });
    expect(await runSeasonRollover(fake, new Date("2026-12-21T00:00:00Z"))).toBe(1);
    error.mockRestore();
  });
});
