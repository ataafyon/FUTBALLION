import { generateBotClub } from "@futballion/worldgen";
import { expect, it } from "vitest";
import { demoScriptInput, playDemoMatch } from "./demo-match";

it("aynı tohumla aynı rakibi ve maç sonucunu üretir", () => {
  const { club, players } = generateBotClub({
    id: "local-club",
    worldId: "world",
    leagueId: "league",
    seed: 29,
    startingBudget: 0,
  });
  const homeClub = { ...club, players, createdAt: "2026-01-01" };
  const match = playDemoMatch(homeClub, 42);

  expect(match).toEqual(playDemoMatch(homeClub, 42));
  expect(match.result.homeTeamId).toBe(homeClub.id);
  expect(match.result.awayTeamId).toBe(match.awayClub.id);
  expect(match.awayClub.name).not.toBe(homeClub.name);
  expect(match.result.events.length).toBeGreaterThan(0);
});

it("izleme verisinde gerçek forma numarası, soyadı ve rakibe deplasman forması kullanır", () => {
  const { club, players } = generateBotClub({
    id: "local-club", worldId: "world", leagueId: "league", seed: 29, startingBudget: 0,
  });
  // Numaraları sıradan farklı yap: 1–11 sırası tesadüfen tutmasın.
  const renumbered = players.map((player, index) => ({ ...player, shirtNumber: 99 - index }));
  const homeClub = { ...club, players: renumbered, createdAt: "2026-01-01" };
  const match = playDemoMatch(homeClub, 42);
  const { teams, players: rows } = demoScriptInput(match);

  const home = rows.filter((row) => row.club_id === homeClub.id);
  expect(home).toHaveLength(11);
  for (const row of home) {
    const player = renumbered.find(({ id }) => id === row.id)!;
    expect(row.shirt_number).toBe(player.shirtNumber);
    expect(row.last_name).toBe(player.lastName);
  }
  expect(teams.home.primaryColor).toBe(homeClub.kits.home.primary);
  expect(teams.away.primaryColor).toBe(match.awayClub.kits.away.primary);
  expect(teams.away.secondaryColor).toBe(match.awayClub.kits.away.secondary);
});
