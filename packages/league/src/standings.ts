import {
  POINTS_FOR_DRAW,
  POINTS_FOR_LOSS,
  POINTS_FOR_WIN,
  type Fixture,
  type StandingRow,
} from "@futballion/shared";

function recordResult(row: StandingRow, scored: number, conceded: number): number {
  row.played++;
  row.goalsFor += scored;
  row.goalsAgainst += conceded;
  let points: number;
  if (scored > conceded) {
    row.won++;
    points = POINTS_FOR_WIN;
  } else if (scored === conceded) {
    row.drawn++;
    points = POINTS_FOR_DRAW;
  } else {
    row.lost++;
    points = POINTS_FOR_LOSS;
  }
  row.points += points;
  return points;
}

function compareOverall(a: StandingRow, b: StandingRow): number {
  return b.points - a.points
    || (b.goalsFor - b.goalsAgainst) - (a.goalsFor - a.goalsAgainst)
    || b.goalsFor - a.goalsFor;
}

export function calculateStandings(
  clubIds: readonly string[],
  fixtures: readonly Fixture[],
): StandingRow[] {
  const rows = new Map<string, StandingRow>();
  const pointsByOpponent = new Map<string, Map<string, number>>();
  for (const clubId of clubIds) {
    rows.set(clubId, {
      clubId, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0,
    });
    pointsByOpponent.set(clubId, new Map());
  }

  for (const { homeClubId, awayClubId, result } of fixtures) {
    const home = rows.get(homeClubId);
    const away = rows.get(awayClubId);
    if (!result || !home || !away) continue;

    const { homeGoals, awayGoals } = result;
    const homePoints = recordResult(home, homeGoals, awayGoals);
    const awayPoints = recordResult(away, awayGoals, homeGoals);
    const homeOpponents = pointsByOpponent.get(homeClubId)!;
    const awayOpponents = pointsByOpponent.get(awayClubId)!;
    homeOpponents.set(awayClubId, (homeOpponents.get(awayClubId) ?? 0) + homePoints);
    awayOpponents.set(homeClubId, (awayOpponents.get(homeClubId) ?? 0) + awayPoints);
  }

  const sorted = [...rows.values()].sort(compareOverall);
  const standings: StandingRow[] = [];
  for (let start = 0; start < sorted.length;) {
    let end = start + 1;
    while (end < sorted.length && compareOverall(sorted[start]!, sorted[end]!) === 0) end++;

    // Use a mini-table for the entire tied group so the comparison is transitive.
    const tied = sorted.slice(start, end).map((row) => ({
      row,
      headToHead: sorted.slice(start, end).reduce(
        (points, opponent) => points + (pointsByOpponent.get(row.clubId)!.get(opponent.clubId) ?? 0),
        0,
      ),
    }));
    tied.sort((a, b) => b.headToHead - a.headToHead
      || a.row.clubId.localeCompare(b.row.clubId, "en"));
    standings.push(...tied.map(({ row }) => row));
    start = end;
  }
  return standings;
}
