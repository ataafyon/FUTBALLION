import type { MatchResult } from "@futballion/shared";
import { expect, it } from "vitest";
import { matchStatistics, statisticRows } from "./statistics";

const result: MatchResult = {
  homeTeamId: "home",
  awayTeamId: "away",
  homeGoals: 1,
  awayGoals: 0,
  events: [
    { minute: 5, type: "goal", teamId: "home" },
    { minute: 10, type: "chance", teamId: "away" },
    { minute: 15, type: "chance", teamId: "home" },
    { minute: 20, type: "yellow", teamId: "home" },
    { minute: 25, type: "red", teamId: "home" },
    { minute: 30, type: "injury", teamId: "away" },
    { minute: 35, type: "chance", teamId: "home" },
  ],
};

it("golleri fırsatlara dahil eder, kart ve sakatlıkları saymaz", () => {
  expect(matchStatistics(result)).toEqual({
    home: { goals: 1, chances: 3, accuracy: 33 },
    away: { goals: 0, chances: 1, accuracy: 0 },
  });
});

it("izlemede yalnızca o ana kadar görünen olayları sayar", () => {
  expect(matchStatistics(result, result.events.slice(0, 1))).toEqual({
    home: { goals: 1, chances: 1, accuracy: 100 },
    away: { goals: 0, chances: 0, accuracy: 0 },
  });
});

it("kaçan penaltıyı kaçan fırsat sayar; penaltı olayının kendisini ayrıca saymaz", () => {
  const penalties: MatchResult = {
    homeTeamId: "home", awayTeamId: "away", homeGoals: 1, awayGoals: 0,
    events: [
      { minute: 12, type: "penalty", teamId: "home" },
      { minute: 12, type: "penalty_missed", teamId: "home" },
      { minute: 60, type: "penalty", teamId: "home" },
      { minute: 60, type: "goal", teamId: "home", setPiece: "penalty" },
    ],
  };
  expect(matchStatistics(penalties).home).toEqual({ goals: 1, chances: 2, accuracy: 50 });
});

it("raporda atak ile aynı sayıyı tekrar eden satır yoktur", () => {
  const { home, away } = matchStatistics(result);
  expect(statisticRows(home, away)).toEqual([
    { label: "Gol fırsatı", home: String(home.chances), away: String(away.chances) },
    { label: "İsabet", home: `%${home.accuracy}`, away: `%${away.accuracy}` },
  ]);
});
