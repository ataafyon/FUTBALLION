import { commentate } from "@futballion/commentary";
import { simulateMatch } from "@futballion/engine";
import { AWAY_TEAM, HOME_TEAM } from "@/features/demo-match/sample-teams";
import { MatchViewer } from "@/features/match-viewer/MatchViewer";

export default function WatchMatchPage() {
  const seed = 1;
  const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
  const homeName = HOME_TEAM.name;
  const awayName = AWAY_TEAM.name;
  const playerNames = Object.fromEntries(
    [...HOME_TEAM.lineup, ...AWAY_TEAM.lineup].map(({ id, name }) => [id, name]),
  );
  const commentary = commentate(result, { homeName, awayName, playerNames, seed });

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="sr-only">Demo maç izle</h1>
      <MatchViewer result={result} homeName={homeName} awayName={awayName} commentary={commentary} />
    </div>
  );
}
