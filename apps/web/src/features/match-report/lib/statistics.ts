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

  // Motor her atağı gol veya kaçan fırsat olarak kaydeder; ayrı bir atak sayısı yoktur.
  const chances = goals + missedChances;
  return {
    goals,
    chances,
    accuracy: chances === 0 ? 0 : Math.round((goals / chances) * 100),
  };
}

export type TeamStatistics = ReturnType<typeof teamStatistics>;

/** Maç raporundaki istatistik satırları. */
export function statisticRows(home: TeamStatistics, away: TeamStatistics) {
  return [
    { label: "Gol fırsatı", home: String(home.chances), away: String(away.chances) },
    { label: "İsabet", home: `%${home.accuracy}`, away: `%${away.accuracy}` },
  ];
}

export function matchStatistics(result: MatchResult, events: readonly MatchEvent[] = result.events) {
  return {
    home: teamStatistics(events, result.homeTeamId),
    away: teamStatistics(events, result.awayTeamId),
  };
}
