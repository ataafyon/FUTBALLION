import { generateBotClub } from "@futballion/worldgen";
import { expect, it } from "vitest";
import { playDemoMatch } from "./demo-match";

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
