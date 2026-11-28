import { generateBotClub } from "@futballion/worldgen";
import type { Fixture } from "@futballion/shared";
import { describe, expect, it, vi } from "vitest";
import { playFixture, runMatchday, type MatchdayStore } from "./run";

const now = new Date("2026-12-01T18:00:00Z");
const fixture: Fixture = {
  id: "first", leagueId: "league", season: 1, round: 1, kickoffAt: now.toISOString(),
  homeClubId: "home", awayClubId: "away", seed: 42, result: null,
};

function makeClub(id: string, isBot: boolean) {
  const { club, players } = generateBotClub({
    id, worldId: "world", leagueId: "league", seed: 10, startingBudget: 0,
  });
  return { id, name: club.name, players, isBot };
}

const home = makeClub("home", false);
const away = makeClub("away", true);

function makeStore(fixtures: Fixture[]) {
  return {
    async nextDue(cutoff) {
      return fixtures.find((match) => match.result === null && match.kickoffAt <= cutoff) ?? null;
    },
    loadClub: vi.fn(async (id) => id === home.id ? home : away),
    saveMatch: vi.fn<MatchdayStore["saveMatch"]>(async (id, result) => {
      const match = fixtures.find((candidate) => candidate.id === id);
      if (!match || match.result !== null) return false;
      match.result = result;
      return true;
    }),
  } satisfies MatchdayStore;
}

describe("Sunucu maç günü", () => {
  it("saati gelen fikstürü oynatır ve sonraki maça dokunmaz", async () => {
    const due = { ...fixture };
    const future = { ...fixture, id: "future", kickoffAt: "2026-12-03T18:00:00.000Z" };
    const store = makeStore([future, due]);

    expect(await runMatchday(store, now)).toBe(1);
    expect(due.result).toBeTruthy();
    expect(future.result).toBeNull();
    expect(store.saveMatch).toHaveBeenCalledOnce();
    const players = store.saveMatch.mock.calls[0]![2];
    expect(players.filter((p) => p.condition === 92)).toHaveLength(22);
  });

  it("ikinci çalıştırmada kadro okumaz ve kayıt yapmaz", async () => {
    const store = makeStore([{ ...fixture }]);
    expect(await runMatchday(store, now)).toBe(1);
    store.loadClub.mockClear();
    store.saveMatch.mockClear();

    expect(await runMatchday(store, now)).toBe(0);
    expect(store.loadClub).not.toHaveBeenCalled();
    expect(store.saveMatch).not.toHaveBeenCalled();
  });

  it("aynı seed ile aynı sonucu ve oyuncu durumlarını üretir", () => {
    const first = playFixture(fixture, home, away);
    expect(playFixture(fixture, home, away)).toEqual(first);
    expect(playFixture({ ...fixture, seed: 77 }, home, away).result).not.toEqual(first.result);
  });
});
