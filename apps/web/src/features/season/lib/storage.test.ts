import { afterEach, expect, it, vi } from "vitest";
import { loadSeason, saveSeason } from "./storage";
import type { LocalSeason } from "./types";

afterEach(() => vi.unstubAllGlobals());

it("sürüm 1 kaydını kulüp varsa okur, bozuk kaydı yok sayar ve kaydı silebilir", () => {
  const entries = new Map<string, string>();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => entries.set(key, value),
      removeItem: (key: string) => entries.delete(key),
    },
  });
  const season: LocalSeason = {
    version: 1, seed: 42, season: 1, leagueId: "demo",
    clubs: [], players: {}, fixtures: [], nextRound: 2,
  };
  saveSeason(season);
  expect(loadSeason()).toBeNull();
  entries.set("futballion.club.v1", JSON.stringify({ id: "local-club" }));
  expect(loadSeason()).toEqual(season);
  entries.set("futballion.season.v1", "{");
  expect(loadSeason()).toBeNull();
  saveSeason(season);
  saveSeason(null);
  expect(loadSeason()).toBeNull();
});
