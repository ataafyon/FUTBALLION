// Maç senaryosundaki oyuncular için karakter listesi (K-2): takım formaları, kaleci renkleri ve kaptan.
// Kulübün deseni maç verisinde yoksa düz forma. Kaptan bilgisi yoksa ilk 11'in ilk saha oyuncusu kaptandır.
// Hakemler ve yedek kulübesi sahnede ayrıca eklenir (MatchScene3D, bench-characters).
import type { MatchKitColors } from "@futballion/kits";
import type { MatchScript } from "@futballion/match-script";
import type { CharacterActor } from "./CharacterBatch";

export function matchPlayerActors(script: Pick<MatchScript, "players" | "home" | "away">, kits: MatchKitColors): CharacterActor[] {
  const captains = new Set<string>();
  for (const side of ["home", "away"] as const) {
    const first = script.players.find((p) => p.side === side && p.role !== "GK");
    if (first) captains.add(first.id);
  }
  return script.players.map((player): CharacterActor => {
    const goalkeeper = player.role === "GK";
    const shirt = !goalkeeper ? kits[player.side]
      : player.side === "home" ? kits.homeGoalkeeper : kits.awayGoalkeeper;
    const team = script[player.side];
    return {
      id: player.id,
      name: player.name,
      number: player.number,
      role: goalkeeper ? "goalkeeper" : "player",
      characterRole: goalkeeper ? "goalkeeper" : captains.has(player.id) ? "captain" : "player",
      color: shirt.color,
      secondary: team.secondaryColor,
      kit: {
        pattern: "solid",
        numberColor: shirt.numberColor,
        crest: { primary: team.primaryColor, secondary: team.secondaryColor },
      },
    };
  });
}
