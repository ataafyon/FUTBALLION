import { describe, expect, it } from "vitest";
import { simulateMatch } from "@futballion/engine";
import type { MatchResult } from "@futballion/shared";
import { DEMO_SCRIPT } from "../demo";
import { validateScript } from "../timeline";
import { buildScript } from "./buildScript";

const result: MatchResult = {
  homeTeamId: "yildiz",
  awayTeamId: "karakartal",
  homeGoals: 1,
  awayGoals: 2,
  events: [
    { type: "goal", minute: 90, teamId: "karakartal", playerId: "away-11" },
    { type: "goal", minute: 45, teamId: "yildiz", playerId: "home-10" },
    { type: "goal", minute: 45, teamId: "karakartal", playerId: "away-10" },
    { type: "yellow", minute: 47, teamId: "yildiz", playerId: "home-2" },
    { type: "red", minute: 47, teamId: "yildiz", playerId: "home-2" },
    { type: "injury", minute: 48, teamId: "karakartal", playerId: "away-3" },
    ...Array.from({ length: 30 }, (_, i) => ({
      type: "chance" as const, minute: i + 1, teamId: "yildiz",
    })),
  ],
};

const build = (speed = 1, seed = 158) =>
  buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, seed, { speed, matchId: "canli-mac" });

describe("buildScript", () => {
  it("motorun ürettiği sonuçları doğrudan oynatır", () => {
    const lineup = (side: "home" | "away") => DEMO_SCRIPT.players
      .filter((player) => player.side === side)
      .map(({ id, name, role }) => ({ id, name, position: role, rating: 50 }));
    const home = { id: "yildiz", name: DEMO_SCRIPT.home.name, lineup: lineup("home") };
    const away = { id: "karakartal", name: DEMO_SCRIPT.away.name, lineup: lineup("away") };
    for (const seed of [1, 42, 158]) {
      const simulated = simulateMatch(home, away, seed);
      const script = buildScript(simulated, DEMO_SCRIPT, DEMO_SCRIPT.players, seed);
      expect(validateScript(script)).toEqual([]);
      expect(script.actions.at(-1)?.score).toEqual({ home: simulated.homeGoals, away: simulated.awayGoals });
    }
  });

  it("motorun gollerini ve aynı dakikadaki sırasını korur", () => {
    const script = build();
    const goals = script.actions.filter((action) => action.kind === "goal");
    expect(goals).toHaveLength(result.homeGoals + result.awayGoals);
    expect(goals.map(({ actor, score }) => [actor, score])).toEqual([
      ["home-10", { home: 1, away: 0 }],
      ["away-10", { home: 1, away: 1 }],
      ["away-11", { home: 1, away: 2 }],
    ]);
    let score = { home: 0, away: 0 };
    for (const action of script.actions) {
      if (action.kind === "goal" && action.side) {
        score = { ...score, [action.side]: score[action.side] + 1 };
      }
      expect(action.score).toEqual(score);
    }
  });

  it("90 dakikayı boşluksuz doldurur ve top yolunu duran toplar dışında korur", () => {
    const script = build();
    expect(validateScript(script)).toEqual([]);
    expect(script.matchId).toBe("canli-mac");
    expect(script.durationMs).toBe(5_400_000);
    expect(script.actions[0]?.kind).toBe("kickoff");
    expect(script.actions.at(-1)?.kind).toBe("full_time");
    let end = 0;
    let ball = script.actions[0]?.ball?.from;
    for (const action of script.actions) {
      expect(action.t).toBeCloseTo(end);
      end = action.t + action.duration;
      if (!action.ball) continue;
      if (action.kind !== "kickoff" && action.kind !== "free_kick") {
        expect(action.ball.from).toEqual(ball);
      }
      ball = action.ball.to;
    }
    expect(end).toBeCloseTo(script.durationMs);
    const quiet = script.actions.filter((action) => action.minute === 70).map((action) => action.kind);
    expect(quiet).toContain("pass");
    expect(quiet).toContain("dribble");
    expect(script.actions.some((action) => action.kind === "interception")).toBe(true);
  });

  it("kart ve sakatlıkları işler, oyuncuları sonraki eylemlerden çıkarır", () => {
    const { actions } = build();
    const red = actions.findIndex((action) => action.kind === "red_card");
    const injury = actions.findIndex((action) => action.kind === "injury");
    expect(actions.slice(red - 2, red + 1).map((action) => action.kind))
      .toEqual(["foul", "yellow_card", "red_card"]);
    expect(actions[red]?.actor).toBe("home-2");
    expect(actions[injury]?.actor).toBe("away-3");
    for (const index of [red, injury]) {
      const id = actions[index]?.actor;
      expect(actions.slice(index + 1).some((action) => action.actor === id || action.target === id)).toBe(false);
    }
    const corners = actions.filter((action) => action.kind === "corner");
    expect(corners.length).toBeGreaterThan(0);
    for (const corner of corners) {
      const header = actions[actions.indexOf(corner) + 1];
      expect(header?.kind).toBe("header");
      expect(header?.actor).toBe(corner.target);
    }
  });

  it("aynı tohumla aynı senaryoyu üretir ve hız yalnızca süreyi değiştirir", () => {
    const normal = build();
    expect(build()).toEqual(normal);
    expect(build(1, 159).actions).not.toEqual(normal.actions);
    expect(build(2)).toEqual({
      ...normal,
      durationMs: normal.durationMs / 2,
      actions: normal.actions.map((action) => ({ ...action, t: action.t / 2, duration: action.duration / 2 })),
    });
    expect(() => build(0)).toThrow(RangeError);
  });
});
