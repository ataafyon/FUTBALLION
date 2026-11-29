import { simulateMatch } from "@futballion/engine";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { AWAY_TEAM, HOME_TEAM } from "@/features/demo-match/sample-teams";
import { prepareMatchScript } from "@/features/live-match-data/script";

export function sampleMatchScript() {
  const seed = 1;
  const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
  const players = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((player, index) => ({
    id: player.id, club_id: team.id, last_name: player.name, shirt_number: index + 1, position: player.position,
  })));
  return prepareMatchScript("ornek-mac", seed, result, {
    home: { ...DEMO_SCRIPT.home, name: HOME_TEAM.name },
    away: { ...DEMO_SCRIPT.away, name: AWAY_TEAM.name },
  }, players).script;
}
