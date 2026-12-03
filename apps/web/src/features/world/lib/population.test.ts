import { ECONOMY_BALANCE } from "@futballion/economy";
import { describe, expect, it, vi } from "vitest";
import { planWorldPopulation, toPlayerRow, writeWorldPopulation, type WorldPopulationWriter } from "./population";

const leagueIds = ["league-1", "league-2", "league-3"];
const now = new Date("2026-11-28T21:30:00Z");

describe("dünya doldurma", () => {
  it("her bot kulübü ekonomideki ortak başlangıç bütçesiyle başlar (eşit başlangıç)", () => {
    const { clubs } = planWorldPopulation("world", leagueIds, 126, now);
    expect(clubs.every(({ budget }) => budget === ECONOMY_BALANCE.startingBudget)).toBe(true);
  });

  it("farklı tohumlarda da kulüp adları veritabanının 24 karakter sınırını aşmaz", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const { clubs } = planWorldPopulation("world", leagueIds, seed, now);
      expect(clubs.filter(({ name }) => name.length > 24).map(({ name }) => name)).toEqual([]);
    }
  }, 20_000);

  it("48 kulüp, 1200 oyuncu ve 720 maç yazar, veritabanındaki kulüp kimliklerini kullanır", async () => {
    const plan = planWorldPopulation("world", leagueIds, 126, now);
    const ids = new Map(plan.clubs.map(({ id }, index) => [id, `stored-${index}`]));
    const insertClubs = vi.fn<WorldPopulationWriter["insertClubs"]>().mockResolvedValue(ids);
    const insertPlayers = vi.fn<WorldPopulationWriter["insertPlayers"]>().mockResolvedValue(undefined);
    const insertFixtures = vi.fn<WorldPopulationWriter["insertFixtures"]>().mockResolvedValue(undefined);

    await writeWorldPopulation({ insertClubs, insertPlayers, insertFixtures }, plan);

    const clubs = insertClubs.mock.calls[0]![0];
    const players = insertPlayers.mock.calls[0]![0];
    const fixtures = insertFixtures.mock.calls[0]![0];
    expect(clubs).toHaveLength(48);
    expect(players).toHaveLength(1200);
    expect(fixtures).toHaveLength(720);
    expect(new Set(clubs.map(({ name }) => name)).size).toBe(48);
    expect(clubs.every(({ name }) => name.length <= 24)).toBe(true);

    for (const leagueId of leagueIds) {
      const leagueClubs = clubs.filter((club) => club.leagueId === leagueId);
      const leagueFixtures = fixtures.filter((fixture) => fixture.leagueId === leagueId);
      const storedIds = new Set(leagueClubs.map(({ id }) => ids.get(id)));
      expect(leagueClubs).toHaveLength(16);
      expect(leagueFixtures).toHaveLength(240);
      for (const id of storedIds) {
        expect(players.filter(({ clubId }) => clubId === id)).toHaveLength(25);
      }
      for (const fixture of leagueFixtures) {
        expect(storedIds.has(fixture.homeClubId)).toBe(true);
        expect(storedIds.has(fixture.awayClubId)).toBe(true);
      }
    }
  });

  it("aynı başlangıç koşullarında aynı dünyayı üretir, takvimi İstanbul'da 2 gün sonra başlatır", () => {
    const plan = planWorldPopulation("world", leagueIds, 126, now);
    expect(planWorldPopulation("world", leagueIds, 126, now)).toEqual(plan);
    expect(planWorldPopulation("world", leagueIds, 127, now)).not.toEqual(plan);
    // 29 Kasım (İstanbul) kurulan dünyanın ilk maçları 2 gün sonra, 1 Aralık'ta.
    expect(plan.fixtures[0]?.kickoffAt).toBe("2026-12-01T07:00:00.000Z");
    expect(plan.fixtures[8]?.kickoffAt).toBe("2026-12-03T07:00:00.000Z");
    expect(plan.fixtures.at(-1)?.round).toBe(30);
  });

  it("kulüp kimliği eksikse oyuncu ve maç yazmaz", async () => {
    const plan = planWorldPopulation("world", leagueIds, 126, now);
    const insertClubs = vi.fn<WorldPopulationWriter["insertClubs"]>().mockResolvedValue(new Map());
    const insertPlayers = vi.fn<WorldPopulationWriter["insertPlayers"]>();
    const insertFixtures = vi.fn<WorldPopulationWriter["insertFixtures"]>();
    await expect(writeWorldPopulation({ insertClubs, insertPlayers, insertFixtures }, plan))
      .rejects.toThrow("Kulüp kimliği bulunamadı");
    expect(insertPlayers).not.toHaveBeenCalled();
    expect(insertFixtures).not.toHaveBeenCalled();
  });
});

describe("bot oyuncu satırı", () => {
  it("ayrıntılı rolü de yazar (bekler, kanatlar ve ön liberolar korunur)", () => {
    const { players } = planWorldPopulation("world", leagueIds, 126, now);
    const rows = players.map(toPlayerRow);
    expect(rows.every((row, index) => row.role === players[index]!.role)).toBe(true);
    const roles = new Set(rows.map(({ role }) => role));
    for (const role of ["LB", "RB", "DM", "AM"]) expect(roles.has(role as never)).toBe(true);
  });
});
