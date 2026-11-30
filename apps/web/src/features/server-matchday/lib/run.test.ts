import { buildMatchTeam } from "@futballion/matchday";
import { generateBotClub } from "@futballion/worldgen";
import { DEFAULT_TEAM_INSTRUCTIONS, FORMATION_SLOTS, roleLine, type Fixture, type Tactic } from "@futballion/shared";
import { describe, expect, it, vi } from "vitest";
import { resolveMatchTactic } from "./lineup";
import { botInstructions, botTacticSeed, playFixture, prepareSide, publicStrength, runMatchday, type MatchdayStore } from "./run";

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
const [keeper, reserveKeeper] = home.players.filter(({ role }) => role === "GK");
const outfield = home.players.filter(({ role }) => role !== "GK");
const savedTactic: Tactic = {
  clubId: home.id,
  formation: "4-3-3",
  startingEleven: [keeper, ...outfield.slice(0, 10)].map(({ id }) => id),
  substitutes: [outfield[10], reserveKeeper, outfield[11], outfield[12]].map(({ id }) => id),
  instructions: { ...DEFAULT_TEAM_INSTRUCTIONS, style: "attacking" },
};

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

describe("Sunucu maç günü antrenmanı", () => {
  it("kadroları yüklemeden önce antrenmanı uygular (antrenman → kadro → kayıt)", async () => {
    const order: string[] = [];
    const base = makeStore([{ ...fixture }]);
    const store: MatchdayStore = {
      nextDue: base.nextDue,
      train: async (due) => { order.push(`train:${due.id}`); },
      loadClub: async (id) => { order.push(`load:${id}`); return base.loadClub(id); },
      saveMatch: async (...args) => { order.push("save"); return base.saveMatch(...args); },
    };
    expect(await runMatchday(store, now)).toBe(1);
    expect(order[0]).toBe(`train:${fixture.id}`);
    expect(order.slice(1, 3).sort()).toEqual([`load:${away.id}`, `load:${home.id}`]);
    expect(order[3]).toBe("save");
  });

  it("antrenman kaydedilemezse maç oynatılmaz (cron sonra tekrar dener)", async () => {
    const base = makeStore([{ ...fixture }]);
    const store: MatchdayStore = {
      ...base,
      train: async () => { throw new Error("Antrenman bilgileri alınamadı."); },
    };
    await expect(runMatchday(store, now)).rejects.toThrow("Antrenman");
    expect(base.loadClub).not.toHaveBeenCalled();
    expect(base.saveMatch).not.toHaveBeenCalled();
  });
});

describe("Sunucu maç günü", () => {
  it.each([
    ["başka kulübün oyuncusu", [away.players[0]!.id, ...savedTactic.startingEleven.slice(1)]],
    ["tekrarlanan oyuncu", [savedTactic.startingEleven[1]!, ...savedTactic.startingEleven.slice(1)]],
    ["eksik ilk 11", savedTactic.startingEleven.slice(1)],
  ])("%s içeren taktik yerine bot taktiğini kullanır", (_, startingEleven) => {
    const tactic = { ...savedTactic, startingEleven };
    expect(resolveMatchTactic(home.id, [...home.players, ...away.players], tactic)).toBeUndefined();
    expect(playFixture(fixture, { ...home, tactic }, away)).toEqual(playFixture(fixture, home, away));
  });

  it("ilk 11 ile çakışan yedek listesini reddeder", () => {
    const tactic = { ...savedTactic, substitutes: [savedTactic.startingEleven[0]!] };
    expect(resolveMatchTactic(home.id, home.players, tactic)).toBeUndefined();
  });

  it("sakat ve cezalı oyuncuları yerine en uygun yedeklerle değiştirir", () => {
    const [injured, suspended] = savedTactic.startingEleven;
    const [injuredReserve, firstReserve, secondReserve, unusedReserve] = savedTactic.substitutes;
    const players = home.players.map((player) => {
      if (player.id === injured || player.id === injuredReserve) {
        return { ...player, injury: { matchesRemaining: 2 } };
      }
      if (player.id === suspended) return { ...player, suspensionMatches: 1 };
      if (player.id === secondReserve) return { ...player, position: "DF" as const, role: "LB" as const };
      if (player.id === unusedReserve) return { ...player, condition: 5 };
      return player;
    });

    expect(resolveMatchTactic(home.id, players, savedTactic)).toEqual({
      ...savedTactic,
      startingEleven: [firstReserve, secondReserve, ...savedTactic.startingEleven.slice(2)],
      substitutes: [unusedReserve],
    });
    const { side } = prepareSide({ ...home, players, tactic: savedTactic });
    expect(side.team.lineup.map(({ position }) => position))
      .toEqual(FORMATION_SLOTS[savedTactic.formation].map(({ role }) => roleLine(role)));
    expect(side.team.lineup[1]).toMatchObject({ id: secondReserve, role: "LB" });
    const { players: states } = playFixture(fixture, { ...home, players, tactic: savedTactic }, away);
    const starters = states.filter(({ condition }) => condition === 92).map(({ id }) => id);
    expect(starters).toEqual(expect.arrayContaining([firstReserve, secondReserve]));
    expect(starters).not.toContain(injured);
    expect(starters).not.toContain(suspended);

    const noBench = { ...savedTactic, substitutes: [] };
    const shortBench = { ...home, players, tactic: noBench };
    expect(resolveMatchTactic(home.id, players, noBench)).toBeUndefined();
    expect(playFixture(fixture, shortBench, away)).toEqual(playFixture(fixture, { ...home, players }, away));
  });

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

  it("bot taktiği rakibin gizli taktiğine ve maç seed'ine bakmaz (adil oyun)", () => {
    const botTeam = buildMatchTeam(away, away.players).team;
    const base = botInstructions(fixture, away, botTeam, home);
    const secretTactic: Tactic = {
      clubId: home.id, formation: "3-4-3",
      startingEleven: [...home.players].reverse().slice(0, 11).map(({ id }) => id),
      substitutes: [], instructions: { ...DEFAULT_TEAM_INSTRUCTIONS, style: "attacking" },
    };
    expect(botInstructions(fixture, away, botTeam, { ...home, tactic: secretTactic })).toEqual(base);
    const reseeded: Fixture = { ...fixture, seed: 999 };
    expect(botInstructions(reseeded, away, botTeam, home)).toEqual(base);
    expect(botTacticSeed(fixture.id, away.id)).toBe(botTacticSeed(fixture.id, away.id));
    expect(botTacticSeed(fixture.id, away.id)).not.toBe(botTacticSeed(fixture.id, home.id));
    expect(botTacticSeed(fixture.id, away.id)).not.toBe(botTacticSeed("second", away.id));
  });

  it("rakip gücü kadrodaki sakat oyuncuları hesaba katar (herkes görebilir)", () => {
    // Forvetler gelişmiş olsun; hepsi sakatlanınca görünür güç düşmeli.
    const strong = { ...home, players: home.players.map((player) => player.position === "FW"
      ? { ...player, attributes: { ...player.attributes, finishing: 90, shotPower: 90, pace: 90 } }
      : player) };
    const injured = { ...strong, players: strong.players.map((player) => player.position === "FW"
      ? { ...player, injury: { matchesRemaining: 3 } }
      : player) };
    expect(publicStrength(injured)).toBeLessThan(publicStrength(strong));
  });

  it("aynı seed ile aynı sonucu ve oyuncu durumlarını üretir", () => {
    const first = playFixture(fixture, home, away);
    expect(playFixture(fixture, home, away)).toEqual(first);
    expect(playFixture({ ...fixture, seed: 77 }, home, away).result).not.toEqual(first.result);
  });
});
