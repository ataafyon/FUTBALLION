import { arrangeSlots } from "@futballion/bot-manager";
import { buildMatchTeam } from "@futballion/matchday";
import { generateBotClub } from "@futballion/worldgen";
import { DEFAULT_TEAM_INSTRUCTIONS, FACILITY_MAX_LEVEL, FORMATION_SLOTS, roleLine, type Fixture, type MatchResult, type Tactic } from "@futballion/shared";
import { describe, expect, it, vi } from "vitest";
import { resolveMatchTactic } from "./lineup";
import { botInstructions, botTacticSeed, playFixture, prepareSide, publicStrength, runMatchday, type Checkpoint, type DueMatch, type MatchdayStore } from "./run";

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
  const saved = new Map<string, { checkpoint: Checkpoint; due: number }>();
  let clock = 0;
  return {
    async nextDue(cutoff) {
      clock = Date.parse(cutoff);
      const match = fixtures.find(({ id, result, kickoffAt }) =>
        result === null && (saved.get(id)?.due ?? Date.parse(kickoffAt)) <= clock);
      return match ? { ...match, previous: saved.get(match.id)?.checkpoint } : null;
    },
    loadClub: vi.fn(async (id) => id === home.id ? home : away),
    saveSegment: vi.fn<MatchdayStore["saveSegment"]>(async (id, _segment, checkpoint) => {
      saved.set(id, { checkpoint: JSON.parse(JSON.stringify(checkpoint)) as Checkpoint, due: clock + 240_000 });
      return true;
    }),
    saveMatch: vi.fn<MatchdayStore["saveMatch"]>(async (id, result) => {
      const match = fixtures.find((candidate) => candidate.id === id);
      if (!match || match.result !== null) return false;
      match.result = result;
      return true;
    }),
  } satisfies MatchdayStore;
}

describe("Sunucu maç günü antrenmanı", () => {
  it("kadroları yüklemeden önce antrenmanı uygular (antrenman → kadro → ilk parça)", async () => {
    const order: string[] = [];
    const base = makeStore([{ ...fixture }]);
    const store: MatchdayStore = {
      nextDue: base.nextDue,
      train: async (cutoff) => { order.push(`train:${cutoff}`); },
      lockTraining: async (due) => { order.push(`lock:${due.id}`); return { [keeper.id]: "Kaleci" }; },
      loadClub: async (id) => { order.push(`load:${id}`); return base.loadClub(id); },
      saveSegment: async (...args) => { order.push("segment"); return base.saveSegment(...args); },
      saveMatch: async (...args) => { order.push("save"); return base.saveMatch(...args); },
    };
    expect(await runMatchday(store, now)).toBe(0);
    expect(order.slice(0, 2)).toEqual([`train:${now.toISOString()}`, `lock:${fixture.id}`]);
    expect(order.slice(2, 4).sort()).toEqual([`load:${away.id}`, `load:${home.id}`]);
    expect(order[4]).toBe("segment");
    order.length = 0;
    await runMatchday(store, new Date(now.getTime() + 300_000));
    expect(order.some((step) => step.startsWith("lock:"))).toBe(false);
    expect(base.saveSegment.mock.lastCall?.[2].trainingAbsences).toEqual({ [keeper.id]: "Kaleci" });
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

  it("maç bulunmadığında da biten seansları işler", async () => {
    const train = vi.fn();
    await expect(runMatchday({ ...makeStore([]), train }, now)).resolves.toBe(0);
    expect(train).toHaveBeenCalledExactlyOnceWith(now.toISOString());
  });

  it("tüm kadro antrenmandaysa takım eksik kalır ve isimler rapora taşınır", async () => {
    const base = makeStore([{ ...fixture }]);
    const absences = Object.fromEntries(home.players.map(({ id, firstName }) => [id, firstName]));
    const lockTraining = vi.fn(async () => absences);
    const store = { ...base, lockTraining };
    for (let tick = 0; tick <= 6; tick++) {
      await runMatchday(store, new Date(now.getTime() + tick * 300_000));
    }
    expect(lockTraining).toHaveBeenCalledTimes(1);
    expect(base.saveMatch.mock.lastCall?.[1]).toMatchObject({
      lineups: { home: { playerIds: Array<string | null>(11).fill(null) } },
      trainingAbsences: absences,
    });
  });
});

describe("Sunucu maç günü", () => {
  it("antrenmandaki kalecinin yerine kaleci yedeğini alır veya yeri boş bırakır", () => {
    const absent = new Set([keeper.id]);
    const withBench = { ...home, tactic: savedTactic };
    const withoutBench = { ...home, tactic: { ...savedTactic, substitutes: [] } };
    const lineup = prepareSide(withBench, absent).side.team.lineup;
    expect(lineup[0]?.id).toBe(reserveKeeper.id);
    expect(prepareSide(withBench, absent).side.team.lineup).toEqual(lineup);
    expect(prepareSide(withoutBench, absent).side.team.lineup.filter(Boolean)).toHaveLength(10);
  });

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

  it("satılan ilk 11 oyuncusunu yedekle değiştirir ve satılan yedeği çıkarır", () => {
    const sold = new Set([keeper.id, savedTactic.substitutes.at(-1)!]);
    const players = home.players.filter(({ id }) => !sold.has(id));
    const tactic = resolveMatchTactic(home.id, players, savedTactic, new Set(), sold);
    expect(tactic).toMatchObject({
      formation: savedTactic.formation,
      instructions: savedTactic.instructions,
      startingEleven: [reserveKeeper.id, ...savedTactic.startingEleven.slice(1)],
      substitutes: savedTactic.substitutes.filter((id) => id !== reserveKeeper.id && !sold.has(id)),
    });
    expect(resolveMatchTactic(home.id, players, { ...savedTactic, substitutes: [] }, new Set(), sold))
      .toMatchObject({ formation: savedTactic.formation, startingEleven: [undefined, ...savedTactic.startingEleven.slice(1)] });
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
    const { result } = playFixture(fixture, { ...home, players, tactic: savedTactic }, away);
    const starters = Object.keys(result.playerMinutes ?? {});
    expect(starters).toEqual(expect.arrayContaining([firstReserve, secondReserve]));
    expect(starters).not.toContain(injured);
    expect(starters).not.toContain(suspended);

    const noBench = { ...savedTactic, substitutes: [] };
    const shortBench = { ...home, players, tactic: noBench };
    expect(resolveMatchTactic(home.id, players, noBench)).toBeUndefined();
    expect(playFixture(fixture, shortBench, away)).toEqual(playFixture(fixture, { ...home, players }, away));
  });

  it("sakat sol stoperin yerine yerin bölgesine en yakın yedeği (sol bek) seçer", () => {
    const tactic: Tactic = { ...savedTactic, formation: "4-4-2" };
    const leftCentreBack = FORMATION_SLOTS["4-4-2"].findIndex(({ role, zone }) => role === "CB" && zone.lane === 1);
    const injured = tactic.startingEleven[leftCentreBack]!;
    const [rightBack, leftBack] = tactic.substitutes.filter((id) => id !== reserveKeeper!.id);
    const players = home.players.map((player) => {
      if (player.id === injured) return { ...player, injury: { matchesRemaining: 2 } };
      // Sağ bek daha küçük forma numaralı: yalnız role bakılsaydı eşitlikte o seçilirdi.
      if (player.id === rightBack) return { ...player, position: "DF" as const, role: "RB" as const, shirtNumber: 12 };
      if (player.id === leftBack) return { ...player, position: "DF" as const, role: "LB" as const, shirtNumber: 13 };
      return player;
    });
    expect(resolveMatchTactic(home.id, players, tactic)?.startingEleven[leftCentreBack]).toBe(leftBack);
  });

  it("her çalışmada yalnız zamanı gelen parçayı oynatır ve bir kez maç sonu yazar", async () => {
    const due = { ...fixture };
    const future = { ...fixture, id: "future", kickoffAt: "2026-12-03T18:00:00.000Z" };
    const store = makeStore([future, due]);

    for (let tick = 0; tick < 6; tick++) {
      expect(await runMatchday(store, new Date(now.getTime() + tick * 300_000))).toBe(0);
      expect(store.saveSegment).toHaveBeenCalledTimes(tick + 1);
      expect(due.result).toBeNull();
    }
    const finish = new Date(now.getTime() + 6 * 300_000);
    expect(await runMatchday(store, finish)).toBe(1);
    expect(due.result).toBeTruthy();
    expect(future.result).toBeNull();
    expect(store.saveMatch).toHaveBeenCalledOnce();
    expect(store.loadClub).toHaveBeenCalledTimes(2);
    const players = store.saveMatch.mock.calls[0]![2];
    expect(players.filter((p) => p.conditionChange < 0).length).toBeGreaterThanOrEqual(22);
    expect(await runMatchday(store, finish)).toBe(0);
    expect(store.saveMatch).toHaveBeenCalledOnce();
  });

  it("dostluk maçı ceza ve sakatlık sayacını azaltmaz, kartları cezaya saymaz (#474)", async () => {
    const [injured, suspended] = home.players.slice(20, 22);
    const marked = {
      ...home,
      players: home.players.map((player) =>
        player.id === injured!.id ? { ...player, injury: { matchesRemaining: 2 } }
          : player.id === suspended!.id ? { ...player, suspensionMatches: 2 } : player),
    };
    async function finalStates(friendly: boolean) {
      const match = { ...fixture, id: friendly ? "dostluk" : "lig", round: friendly ? 0 : 1, friendly };
      const store = makeStore([match]);
      store.loadClub.mockImplementation(async (id) => id === home.id ? marked : away);
      for (let tick = 0; tick <= 6; tick++) await runMatchday(store, new Date(now.getTime() + tick * 300_000));
      expect(store.saveMatch).toHaveBeenCalledOnce();
      return new Map(store.saveMatch.mock.calls[0]![2].map((state) => [state.id, state]));
    }

    const friendly = await finalStates(true);
    expect(friendly.get(injured!.id)!.injury).toEqual({ matchesRemaining: 2 });
    expect(friendly.get(suspended!.id)!.suspensionMatches).toBe(2);
    for (const player of marked.players) {
      expect(friendly.get(player.id)!.yellowCards).toBe(player.yellowCards);
    }
    expect([...friendly.values()].filter((state) => state.conditionChange < 0).length).toBeGreaterThanOrEqual(11);

    const league = await finalStates(false);
    expect(league.get(injured!.id)!.injury).toEqual({ matchesRemaining: 1 });
    expect(league.get(suspended!.id)!.suspensionMatches).toBe(1);
  });

  it("ikinci çalıştırmada kadro okumaz ve kayıt yapmaz", async () => {
    const store = makeStore([{ ...fixture }]);
    expect(await runMatchday(store, now)).toBe(0);
    store.loadClub.mockClear();
    store.saveSegment.mockClear();

    expect(await runMatchday(store, now)).toBe(0);
    expect(store.loadClub).not.toHaveBeenCalled();
    expect(store.saveSegment).not.toHaveBeenCalled();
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

  it("fizik tedavi kliniği sakatlık süresini kısaltır, kondisyon merkezi kondisyonu artırır (GAME_DESIGN §10)", () => {
    const seed = Array.from({ length: 500 }, (_, index) => index + 1).find((candidate) =>
      playFixture({ ...fixture, seed: candidate }, home, away).result.events.some((event) =>
        event.type === "injury" && event.teamId === home.id && (event.matchesOut ?? 1) >= 2));
    expect(seed).toBeDefined();
    const seeded = { ...fixture, seed: seed! };
    const basic = playFixture(seeded, home, away);
    const equippedLevels = { physioClinic: FACILITY_MAX_LEVEL, fitnessCenter: FACILITY_MAX_LEVEL };
    const equipped = playFixture(seeded, {
      ...home, facilityLevels: equippedLevels,
    }, away);
    expect(equipped.result).toEqual(basic.result);

    const injury = basic.result.events.find((event) =>
      event.type === "injury" && event.teamId === home.id && (event.matchesOut ?? 1) >= 2)!;
    const before = basic.players.find(({ id }) => id === injury.playerId)!;
    const after = equipped.players.find(({ id }) => id === injury.playerId)!;
    expect(after.injury!.matchesRemaining).toBeLessThan(before.injury!.matchesRemaining);
    expect(after.injury!.matchesRemaining).toBeGreaterThanOrEqual(1);

    const homeIds = new Set(home.players.map(({ id }) => id));
    const resting = { ...home, players: home.players.map((player) => ({
      ...player, condition: 40, conditionUpdatedAt: new Date(now.getTime() - 48 * 3_600_000).toISOString(),
    })) };
    const recovered = playFixture(seeded, { ...resting, facilityLevels: equippedLevels }, away);
    const withoutFacility = playFixture(seeded, resting, away);
    const unused = withoutFacility.players.find(({ id, conditionChange }) => homeIds.has(id) && conditionChange === 0)!;
    expect(recovered.players.find(({ id }) => id === unused.id)!.condition - unused.condition).toBeCloseTo(9);
    const awayStates = (states: typeof basic.players) => states.filter(({ id }) => !homeIds.has(id));
    expect(awayStates(equipped.players)).toEqual(awayStates(basic.players));
  });

  it("aynı seed ile aynı sonucu ve oyuncu durumlarını üretir", () => {
    const first = playFixture(fixture, home, away);
    expect(playFixture(fixture, home, away)).toEqual(first);
    expect(playFixture({ ...fixture, seed: 77 }, home, away).result).not.toEqual(first.result);
  });
});

it("ikinci yarıda sahadaki oyuncuları taktik ekranının kuralıyla yerleştirir", async () => {
  const formation = "5-4-1";
  const match: DueMatch = { ...fixture, twoHalves: true, homeChange: { formation } };
  const store = makeStore([match]);
  store.loadClub.mockImplementation(async (id) => id === home.id ? { ...home, tactic: savedTactic } : away);

  await runMatchday(store, now);
  const first = store.saveSegment.mock.lastCall![2];
  const active = new Set(first.state.homeState.lineup.map(({ id }) => id));
  const expected = arrangeSlots(first.home.players.filter(({ id }) => active.has(id)), formation)
    .flatMap((player, index) => player ? [{ id: player.id, slotRole: FORMATION_SLOTS[formation][index]!.role }] : []);

  await runMatchday(store, new Date(now.getTime() + 240_000));
  const [, half, second, events, broadcast] = store.saveSegment.mock.lastCall!;
  expect(half).toBe(2);
  const removed = new Set(events.filter(({ type }) => type === "red" || type === "injury").map(({ playerId }) => playerId));
  const surviving = second.state.homeState.lineup.filter(({ id }) => active.has(id) && !removed.has(id));
  expect(surviving.map(({ id, slotRole }) => ({ id, slotRole })))
    .toEqual(expected.filter(({ id }) => !removed.has(id)));
  expect(broadcast?.lineups?.home.formation).toBe(savedTactic.formation);
});

describe("Kupa maçı", () => {
  it("uzatma ve penaltıları ikinci parçaya ekler ve aynı sonucu maç sonunda kaydeder", async () => {
    for (let seed = 1; seed <= 40; seed++) {
      const cup: Fixture = { ...fixture, id: "kupa-yayin", seed };
      const base = makeStore([cup]);
      const store: MatchdayStore = {
        ...base,
        nextDue: async (cutoff) => {
          const due = await base.nextDue(cutoff);
          return due ? { ...due, knockout: true, twoHalves: true } : null;
        },
      };
      await runMatchday(store, now);
      expect(base.saveSegment.mock.lastCall?.[4]?.actions.some(({ minute }) => minute > 45)).toBe(false);
      await runMatchday(store, new Date(now.getTime() + 240_000));
      expect(base.saveMatch).not.toHaveBeenCalled();
      const [, segment, checkpoint, , broadcast] = base.saveSegment.mock.lastCall!;
      const kicks = broadcast?.actions.flatMap(({ shootout }) => shootout ? [shootout] : []) ?? [];
      if (!kicks.length) continue;
      expect(segment).toBe(2);
      expect(checkpoint.state.minute).toBe(120);
      expect(broadcast?.actions.some(({ kind, minute }) => kind === "extra_time" && minute === 91)).toBe(true);
      await runMatchday(store, new Date(now.getTime() + 480_000));
      expect(base.saveMatch).toHaveBeenCalledOnce();
      const result = base.saveMatch.mock.lastCall?.[1];
      expect(result?.shootout?.kicks.map(({ scored }) => scored)).toEqual(kicks.map(({ scored }) => scored));
      expect(result?.shootout).toMatchObject({ home: kicks.at(-1)?.home, away: kicks.at(-1)?.away });
      return;
    }
    throw new Error("Penaltı atışına giden kupa maçı bulunamadı.");
  });
  it("parçalı oynanan kupa maçı her zaman kazananla biter; berabere 90 dakikada uzatma oynanır", async () => {
    let extraTime = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const cup = { ...fixture, id: `kupa-${seed}`, seed, result: null };
      const base = makeStore([cup]);
      const store: MatchdayStore = {
        ...base,
        nextDue: async (cutoff) => {
          const due = await base.nextDue(cutoff);
          return due ? { ...due, knockout: true } : null;
        },
      };
      let clock = now.getTime();
      while (cup.result === null && clock < now.getTime() + 60 * 60_000) {
        await runMatchday(store, new Date(clock));
        clock += 300_000;
      }
      const result = cup.result as MatchResult | null;
      expect(result).not.toBeNull();
      const home = result!.homeGoals + (result!.shootout?.home ?? 0);
      const away = result!.awayGoals + (result!.shootout?.away ?? 0);
      expect(home).not.toBe(away);
      if (result!.extraTime) extraTime++;
    }
    expect(extraTime).toBeGreaterThan(0);
  });
});
