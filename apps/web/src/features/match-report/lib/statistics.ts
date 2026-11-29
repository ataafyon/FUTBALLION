import type { MatchEvent, MatchResult } from "@futballion/shared";

function teamStatistics(events: readonly MatchEvent[], teamId: string) {
  let goals = 0;
  let missedChances = 0;

  for (const event of events) {
    if (event.teamId !== teamId) continue;
    if (event.type === "goal") goals++;
    // Motor kaçan penaltıyı "chance" değil "penalty_missed" olarak kaydeder.
    if (event.type === "chance" || event.type === "penalty_missed") missedChances++;
  }

  // Motor her atağı gol veya kaçan fırsat olarak kaydeder.
  const chances = goals + missedChances;
  return {
    goals,
    attacks: chances,
    chances,
    accuracy: chances === 0 ? 0 : Math.round((goals / chances) * 100),
  };
}

export function matchStatistics(result: MatchResult, events: readonly MatchEvent[] = result.events) {
  return {
    home: teamStatistics(events, result.homeTeamId),
    away: teamStatistics(events, result.awayTeamId),
  };
}
