import { FORMATION_SLOTS, roleLine, type SubstitutionRule } from "@futballion/shared";
import { expect, it } from "vitest";
import { simulateMatch } from "./simulate";
import type { SimulationTeam } from "./tactics";

function team(id: string): SimulationTeam {
  const lineup = FORMATION_SLOTS["4-4-2"].map(({ role }, index) => ({
    id: `${id}-${index}`, name: `Oyuncu ${index + 1}`, role, position: roleLine(role), rating: 65,
  }));
  return {
    id, name: id, lineup,
    substitutes: lineup.slice(0, 7).map((player) => ({ ...player, id: `yedek-${player.id}` })),
  };
}

function rule(index: number, minute: number): SubstitutionRule {
  return { minute, condition: "minute", outgoingId: `ev-${index}`, incomingId: `yedek-ev-${index}` };
}

it("60. dakikada planı uygular ve iki oyuncunun süresini kaydeder", () => {
  const home = { ...team("ev"), substitutionPlan: [rule(1, 60)] };
  const away = team("misafir");
  const result = simulateMatch(home, away, 42);
  expect(result.events).toContainEqual({
    type: "substitution", teamId: "ev", playerId: "ev-1", replacementId: "yedek-ev-1", minute: 60,
  });
  expect(result.playerMinutes).toMatchObject({ "ev-1": 60, "yedek-ev-1": 30 });
  expect(simulateMatch(home, away, 42)).toEqual(result);
});

it("aynı dakikayı tek pencere sayar, devre arasında pencere harcamaz ve altıncı değişikliği reddeder", () => {
  const substitutionPlan = [rule(0, 1), rule(1, 2), rule(2, 3), rule(3, 3), rule(4, 46), rule(5, 46)];
  const home = { ...team("ev"), substitutionPlan };
  const result = simulateMatch(home, team("misafir"), 42);
  expect(result.events.filter((event) => event.teamId === "ev" && event.type === "substitution")
    .map(({ minute }) => minute)).toEqual([1, 2, 3, 3, 46]);
  expect(result.playerMinutes?.["yedek-ev-4"]).toBe(45);
});

it("beş planlı değişiklik sonrası sakatlıkta altıncı değişikliği yapmaz", () => {
  const home = { ...team("ev"), substitutionPlan: [1, 2, 3, 4, 5].map((index) => rule(index, 1)) };
  const away = team("misafir");
  const result = Array.from({ length: 60 }, (_, seed) => simulateMatch(home, away, seed))
    .find(({ events }) => events.some(({ type, teamId, minute, playerId }) =>
      teamId === "ev" && type === "injury" && minute > 1 && playerId !== "ev-0") &&
      events.filter(({ type, teamId, minute }) => teamId === "ev" && type === "substitution" && minute === 1).length === 5);
  expect(result).toBeDefined();
  expect(result!.events.filter(({ type, teamId }) => teamId === "ev" && type === "substitution")).toHaveLength(5);
});

it("kondisyon ve skor koşullarını değerlendirir", () => {
  const home = team("ev");
  home.lineup[1] = { ...home.lineup[1]!, condition: 49 };
  home.substitutionPlan = [
    { ...rule(1, 1), condition: "fitness", threshold: 50 },
    { ...rule(2, 1), condition: "fitness", threshold: 100 },
    { ...rule(3, 1), condition: "leading" },
  ];
  const result = simulateMatch(home, team("misafir"), 42);
  const planned = result.events.filter(({ type, teamId }) => type === "substitution" && teamId === "ev");
  expect(planned).toContainEqual(expect.objectContaining({ playerId: "ev-1", minute: 1 }));
  expect(planned).not.toContainEqual(expect.objectContaining({ playerId: "ev-2" }));
  const leading = planned.find(({ playerId }) => playerId === "ev-3")!;
  expect(leading.minute).toBeGreaterThan(1);
  const earlierGoals = result.events.filter(({ minute, type }) => minute < leading.minute && type === "goal");
  expect(earlierGoals.filter(({ teamId }) => teamId === "ev").length)
    .toBeGreaterThan(earlierGoals.filter(({ teamId }) => teamId === "misafir").length);
});

it("dördüncü normal pencereyi reddeder", () => {
  const home = { ...team("ev"), substitutionPlan: [rule(0, 1), rule(1, 2), rule(2, 3), rule(3, 4)] };
  const result = simulateMatch(home, team("misafir"), 42);
  expect(result.events.filter((event) => event.teamId === "ev" && event.type === "substitution")
    .map(({ minute }) => minute)).toEqual([1, 2, 3]);
});

it("sakatlanan oyuncuyu değiştirerek 11 kişiyi korur ve kırmızı kartlı oyuncuyu değiştirmez", () => {
  const home = team("ev");
  const away = team("misafir");
  const found = Array.from({ length: 60 }, (_, seed) => simulateMatch(home, away, seed))
    .find(({ events }) => {
      const incidents = events.filter(({ teamId, type }) => teamId === "ev" && (type === "injury" || type === "red"));
      return incidents.length === 1 && incidents[0]?.type === "injury" && events.some(({ teamId, type }) =>
        teamId === "ev" && type === "substitution");
    });
  expect(found).toBeDefined();
  const injury = found!.events.find(({ type, teamId }) => type === "injury" && teamId === "ev")!;
  expect(found!.events).toContainEqual(expect.objectContaining({
    type: "substitution", playerId: injury.playerId, minute: injury.minute, teamId: "ev",
  }));
  expect(Object.entries(found!.playerMinutes!).filter(([id]) => id.includes("ev-"))
    .reduce((sum, [, minutes]) => sum + minutes, 0)).toBe(11 * 90);

  const redResult = Array.from({ length: 60 }, (_, seed) => simulateMatch(home, away, seed))
    .find(({ events }) => events.some(({ type, teamId }) => type === "red" && teamId === "ev"));
  const red = redResult?.events.find(({ type, teamId }) => type === "red" && teamId === "ev");
  expect(red).toBeDefined();
  expect(redResult!.events).not.toContainEqual(expect.objectContaining({ type: "substitution", playerId: red!.playerId }));
});
