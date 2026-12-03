import type { MatchResult } from "@futballion/shared";
import type { Side } from "./types";

type Score = { home: number; away: number };

export function shootoutKicks(result: Pick<MatchResult, "homeTeamId" | "shootout">) {
  const score: Score = { home: 0, away: 0 };
  return (result.shootout?.kicks ?? []).map((kick) => {
    const side: Side = kick.teamId === result.homeTeamId ? "home" : "away";
    if (kick.scored) score[side]++;
    return { ...kick, side, ...score };
  });
}

export function knockoutScore(score: Score, extraTime: boolean, shootout?: Score) {
  return [score.home + "–" + score.away + (extraTime ? " (uzt.)" : ""),
    shootout && "pen. " + shootout.home + "–" + shootout.away].filter(Boolean).join(" · ");
}
