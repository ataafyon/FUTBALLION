import type { MatchResult } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { prepareBroadcast } from "./broadcast";
import type { Checkpoint } from "./run";

const checkpoint = {
  state: {
    home: { team: { name: "Ev", lineup: [{ id: "ev-1" }, { id: "ev-9" }] } },
    away: { team: { name: "Deplasman", lineup: [{ id: "dep-1" }, { id: "dep-9" }] } },
  },
  home: { players: [
    { id: "ev-1", clubId: "ev", lastName: "Kaleci", shirtNumber: 1, position: "GK" },
    { id: "ev-9", clubId: "ev", lastName: "Forvet", shirtNumber: 9, position: "FW" },
  ] },
  away: { players: [
    { id: "dep-1", clubId: "dep", lastName: "Eldiven", shirtNumber: 1, position: "GK" },
    { id: "dep-9", clubId: "dep", lastName: "Golcü", shirtNumber: 9, position: "FW" },
  ] },
} as unknown as Checkpoint;

const result: MatchResult = {
  homeTeamId: "ev", awayTeamId: "dep", homeGoals: 1, awayGoals: 1,
  events: [
    { minute: 20, type: "goal", teamId: "ev", playerId: "ev-9" },
    { minute: 70, type: "goal", teamId: "dep", playerId: "dep-9" },
  ],
};

describe("prepareBroadcast", () => {
  it("ilk yarıyı 45. dakikaya kadar keser ve süreyi sıfırdan başlatır", () => {
    const half = prepareBroadcast("maç", checkpoint, result, 1);
    expect(half.actions.length).toBeGreaterThan(0);
    expect(half.actions.every(({ minute }) => minute <= 45)).toBe(true);
    expect(half.actions[0]!.t).toBe(0);
    expect(half.events.map(({ event }) => event.minute)).toEqual([20]);
    for (const { offset } of half.events) {
      expect(offset).toBeGreaterThanOrEqual(0);
      expect(offset).toBeLessThanOrEqual(half.duration);
    }
    expect(half.players.length).toBeGreaterThan(0);
  });

  it("ikinci yarıyı 45. dakikadan sonrası için hazırlar", () => {
    const half = prepareBroadcast("maç", checkpoint, result, 2);
    expect(half.actions.length).toBeGreaterThan(0);
    expect(half.actions.every(({ minute }) => minute > 45)).toBe(true);
    expect(half.actions[0]!.t).toBe(0);
    expect(half.events.map(({ event }) => event.minute)).toEqual([70]);
    for (const { offset } of half.events) {
      expect(offset).toBeGreaterThanOrEqual(0);
      expect(offset).toBeLessThanOrEqual(half.duration);
    }
    expect(half.players).toEqual([]);
  });
});
