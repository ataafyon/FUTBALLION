import { createRng, simulateMatchWithTactics } from "@futballion/engine";
import { generateBotClub } from "@futballion/worldgen";
import { pickLineup } from "../../season/lib/demo-season";
import type { SavedClub } from "../../team-builder/lib/storage";

export function playDemoMatch(homeClub: SavedClub, seed: number) {
  const rng = createRng(seed);
  const { club, players } = generateBotClub({
    id: "match-demo-bot",
    worldId: "match-demo-world",
    leagueId: "match-demo-league",
    seed: Math.floor(rng() * 0x100000000),
    usedNames: [homeClub.name],
    startingBudget: 0,
  });
  const awayClub = { ...club, players };
  const result = simulateMatchWithTactics(
    { team: { id: homeClub.id, name: homeClub.name, lineup: pickLineup(homeClub.players) } },
    { team: { id: awayClub.id, name: awayClub.name, lineup: pickLineup(awayClub.players) } },
    seed,
  );

  return { result, homeClub, awayClub };
}
