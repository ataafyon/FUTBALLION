import { createRng } from "@futballion/engine";
import type { PlayStyle } from "@futballion/shared";
import { simulateSeason } from "./simulate";

export interface BalanceReportOptions {
  seasons: number;
  seed: number;
}

function summarizePoints(points: number[]) {
  const histogram: Record<number, number> = {};
  for (const value of points) histogram[value] = (histogram[value] ?? 0) + 1;
  return {
    min: Math.min(...Object.keys(histogram).map(Number)),
    max: Math.max(...Object.keys(histogram).map(Number)),
    mean: points.reduce((sum, value) => sum + value, 0) / points.length,
    histogram,
  };
}

const ageGroup = (age: number) => age <= 21 ? "young" : age <= 29 ? "adult" : "veteran";
const mean = (total: number, count: number) => count === 0 ? 0 : total / count;

/** Her örnek, eşit başlangıç kadrolarıyla oynanan bağımsız bir bot ligi sezonudur. */
export function runBalanceReport({ seasons, seed }: BalanceReportOptions) {
  if (!Number.isSafeInteger(seasons) || seasons < 1) {
    throw new RangeError("Sezon sayısı pozitif bir tam sayı olmalı.");
  }
  if (!Number.isSafeInteger(seed)) throw new RangeError("Tohum bir tam sayı olmalı.");

  const rng = createRng(seed);
  const tactics: Record<PlayStyle, { played: number; wins: number }> = {
    attacking: { played: 0, wins: 0 },
    balanced: { played: 0, wins: 0 },
    defensive: { played: 0, wins: 0 },
  };
  const development = {
    young: { players: 0, totalChange: 0 },
    adult: { players: 0, totalChange: 0 },
    veteran: { players: 0, totalChange: 0 },
  };
  const points: number[] = [];
  let matches = 0;
  let homeGoals = 0;
  let awayGoals = 0;
  let homeWins = 0;
  let awayWins = 0;
  let draws = 0;
  const incidents = { yellow: 0, red: 0, injury: 0 };

  for (let index = 0; index < seasons; index++) {
    const season = simulateSeason(Math.floor(rng() * 0x100000000));
    for (const { result, homeStyle, awayStyle } of season.matches) {
      matches++;
      homeGoals += result.homeGoals;
      awayGoals += result.awayGoals;
      tactics[homeStyle].played++;
      tactics[awayStyle].played++;
      if (result.homeGoals > result.awayGoals) {
        homeWins++;
        tactics[homeStyle].wins++;
      } else if (result.awayGoals > result.homeGoals) {
        awayWins++;
        tactics[awayStyle].wins++;
      } else {
        draws++;
      }
      for (const { type } of result.events) {
        if (type === "yellow" || type === "red" || type === "injury") incidents[type]++;
      }
    }
    for (const row of season.standings) points.push(row.points);
    for (const { age, change } of season.development) {
      const group = development[ageGroup(age)];
      group.players++;
      group.totalChange += change;
    }
  }

  const winRate = (style: PlayStyle) => ({
    ...tactics[style], winRate: mean(tactics[style].wins, tactics[style].played),
  });
  const ageSummary = (group: keyof typeof development) => ({
    players: development[group].players,
    meanChange: mean(development[group].totalChange, development[group].players),
  });

  return {
    seasons, seed, matches,
    perMatch: {
      goals: mean(homeGoals + awayGoals, matches),
      yellowCards: mean(incidents.yellow, matches),
      redCards: mean(incidents.red, matches),
      injuries: mean(incidents.injury, matches),
    },
    points: summarizePoints(points),
    tactics: {
      attacking: winRate("attacking"), balanced: winRate("balanced"), defensive: winRate("defensive"),
    },
    homeAdvantage: {
      homeWinRate: mean(homeWins, matches),
      awayWinRate: mean(awayWins, matches),
      drawRate: mean(draws, matches),
      winRateDifference: mean(homeWins - awayWins, matches),
      goalsPerMatchDifference: mean(homeGoals - awayGoals, matches),
    },
    development: {
      young: ageSummary("young"), adult: ageSummary("adult"), veteran: ageSummary("veteran"),
    },
  };
}

export type BalanceReport = ReturnType<typeof runBalanceReport>;

export { formatReport } from "./format";
