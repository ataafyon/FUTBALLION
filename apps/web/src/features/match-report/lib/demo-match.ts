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

/**
 * Demo maçın izleme verisi (prepareMatchScript girdisi), gerçek maç yayınıyla aynı kurallarla:
 * oyuncunun kendi forma numarası ve soyadı; ev sahibi iç saha, rakip deplasman forması.
 */
export function demoScriptInput({ homeClub, awayClub }: Pick<ReturnType<typeof playDemoMatch>, "homeClub" | "awayClub">) {
  const teams = {
    home: {
      name: homeClub.name, shortName: homeClub.shortName,
      primaryColor: homeClub.kits.home.primary, secondaryColor: homeClub.kits.home.secondary,
    },
    away: {
      name: awayClub.name, shortName: awayClub.shortName,
      primaryColor: awayClub.kits.away.primary, secondaryColor: awayClub.kits.away.secondary,
    },
  };
  const players = [homeClub, awayClub].flatMap(({ id, players: squad }) => {
    const byId = new Map(squad.map((player) => [player.id, player]));
    return pickLineup(squad).map((starter, index) => {
      const player = byId.get(starter.id);
      return {
        id: starter.id, club_id: id, position: starter.position,
        last_name: player?.lastName ?? starter.name,
        shirt_number: player?.shirtNumber ?? index + 1,
      };
    });
  });
  return { teams, players };
}
