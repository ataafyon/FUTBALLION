import { DEFAULT_TEAM_INSTRUCTIONS, STARTING_ATTRIBUTES, type Tactic } from "@futballion/shared";
import { generateBotClub } from "@futballion/worldgen";
import { describe, expect, it } from "vitest";
import { buildMatchTeam, createLocalSeason, playRound } from "./index";
import { updateMatchSquad } from "./player-state";

const { club: userClub, players: userPlayers } = generateBotClub({
  id: "user", worldId: "demo", leagueId: "demo", seed: 12, startingBudget: 0,
});
const input = { userClub, userPlayers, seed: 42 };

describe("yerel sezon", () => {
  it("aynı tohumla 16 kulüplü, 30 haftalık ve 240 maçlık aynı sezonu üretir", () => {
    const season = createLocalSeason(input);
    expect(season).toEqual(createLocalSeason(input));
    expect(season.clubs).toHaveLength(16);
    expect(season.clubs.filter((club) => club.isUser)).toHaveLength(1);
    expect(season.fixtures).toHaveLength(240);
    expect(new Set(season.fixtures.map((fixture) => fixture.round)).size).toBe(30);
  });

  it("sekiz maç oynatır ve tekrar çağrıda kondisyonu ikinci kez değiştirmez", () => {
    const season = createLocalSeason(input);
    const starters = buildMatchTeam(userClub, userPlayers).team.lineup;
    season.players.user = userPlayers.map((p) => ({
      ...p,
      condition: starters.some((starter) => starter.id === p.id) ? 3 : 98,
    }));
    const played = playRound(season, 1);
    expect(played).toEqual(playRound(season, 1));
    expect(played.fixtures.filter((fixture) => fixture.result)).toHaveLength(8);
    expect(played.nextRound).toBe(2);
    expect(playRound(played, 1)).toBe(played);
    expect(playRound(season, 2)).toBe(season);
    expect(season.fixtures.every((fixture) => !fixture.result)).toBe(true);
    for (const player of played.players.user!) {
      expect(player.condition).toBe(starters.some((starter) => starter.id === player.id) ? 0 : 100);
    }
  });
});

describe("maç kadrosu", () => {
  it("varsayılan 4-4-2'de her mevkinin güçlü oyuncularını seçer", () => {
    const strongest = { ...userPlayers.find((p) => p.position === "GK")!, attributes: { ...STARTING_ATTRIBUTES, reflexes: 100 } };
    const players = userPlayers.map((p) => p.id === strongest.id ? strongest : p).reverse();
    const { team, formation } = buildMatchTeam(userClub, players);
    expect(formation).toBe("4-4-2");
    expect(team.lineup.map((p) => p.position)).toEqual(["GK", "DF", "DF", "DF", "DF", "MF", "MF", "MF", "MF", "FW", "FW"]);
    expect(team.lineup[0]?.id).toBe(strongest.id);
    expect(team.lineup[0]?.rating).toBeGreaterThan(50);
  });

  it("taktiği kullanır, sakat ve cezalı oyuncuları değiştirir", () => {
    const [injured, banned, selected] = userPlayers;
    const instructions = { ...DEFAULT_TEAM_INSTRUCTIONS, pressing: "high" } as const;
    const tactic: Tactic = {
      clubId: userClub.id, formation: "4-3-3", instructions,
      startingEleven: [injured!.id, banned!.id, selected!.id, selected!.id],
      substitutes: [],
    };
    const players = userPlayers.map((p) => ({
      ...p,
      injury: p === injured ? { matchesRemaining: 1 } : null,
      suspensionMatches: p === banned ? 1 : 0,
    }));
    const side = buildMatchTeam(userClub, players, tactic);
    const ids = side.team.lineup.map((p) => p.id);
    expect(side.formation).toBe("4-3-3");
    expect(side.instructions).toEqual(instructions);
    expect(side.team.lineup.filter((p) => p.position === "FW")).toHaveLength(3);
    expect(ids[2]).toBe(selected!.id);
    expect(new Set(ids).size).toBe(11);
    expect(ids).not.toContain(injured!.id);
    expect(ids).not.toContain(banned!.id);
  });

  it("motora yaşı ve özellikleri de aktarır (deneyim ve duran top kuralları için)", () => {
    const players = userPlayers.map((p, index) => index === 0
      ? { ...p, age: 33, attributes: { ...p.attributes, crossing: 88 } }
      : p);
    const lineup = buildMatchTeam(userClub, players).team.lineup;
    for (const player of lineup) {
      const source = players.find(({ id }) => id === player.id)!;
      expect(player.age).toBe(source.age);
      expect(player.attributes).toEqual(source.attributes);
    }
    const veteran = lineup.find(({ id }) => id === players[0]!.id);
    if (veteran) expect(veteran).toMatchObject({ age: 33, attributes: { crossing: 88 } });
  });

  it("eski cezaları ve sakatlıkları azaltır, yeni maç olaylarını uygular", () => {
    const [first, second, third] = userPlayers;
    const players = [
      { ...first!, injury: { matchesRemaining: 1 }, suspensionMatches: 1 },
      { ...second!, yellowCards: 4 },
      third!,
    ];
    const { team } = buildMatchTeam(userClub, players);
    const updated = updateMatchSquad(players, team, [
      { minute: 10, teamId: team.id, playerId: second!.id, type: "yellow" },
      { minute: 20, teamId: team.id, playerId: third!.id, type: "red" },
      { minute: 25, teamId: team.id, playerId: third!.id, type: "injury", matchesOut: 2 },
    ]);
    expect(updated[0]).toMatchObject({ injury: null, suspensionMatches: 0 });
    expect(updated[1]).toMatchObject({ yellowCards: 5, suspensionMatches: 1 });
    expect(updated[2]).toMatchObject({ injury: { matchesRemaining: 2 }, suspensionMatches: 1 });
  });
});
