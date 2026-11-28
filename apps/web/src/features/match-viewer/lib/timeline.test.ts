import type { MatchEvent, MatchResult } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { buildMatchTimeline } from "./timeline";

function makeResult(events: MatchEvent[] = []): MatchResult {
  return { homeTeamId: "home", awayTeamId: "away", homeGoals: 1, awayGoals: 1, events };
}

describe("buildMatchTimeline", () => {
  it("deterministically represents kickoff and every minute of an uneventful match", () => {
    const result = makeResult();
    const timeline = buildMatchTimeline(result);
    expect(timeline).toEqual(buildMatchTimeline(result));
    expect(timeline.map(({ minute }) => minute)).toEqual(Array.from({ length: 91 }, (_, i) => i));
    expect(timeline[0]).toMatchObject({
      ball: { zone: "midfield", lane: "center" },
      homeGoals: 0,
      awayGoals: 0,
    });
    expect(new Set(timeline.map(({ ball }) => ball.zone)).size).toBe(3);
    expect(new Set(timeline.map(({ ball }) => ball.lane)).size).toBe(3);
  });

  it("keeps same-minute events in order and gives goals priority for ball placement", () => {
    const goal = { minute: 20, type: "goal", teamId: "away" } as const;
    const card = { minute: 20, type: "yellow", teamId: "home" } as const;
    const chance = { minute: 16, type: "chance", teamId: "home" } as const;
    const result = makeResult([goal, chance, card]);
    const timeline = buildMatchTimeline(result);

    expect(timeline[16].ball).toMatchObject({ zone: "attack", side: "home" });
    expect(timeline[19].awayGoals).toBe(0);
    expect(timeline[20]).toMatchObject({
      events: [goal, card],
      ball: { zone: "attack", lane: "center", side: "away" },
      homeGoals: 0,
      awayGoals: 1,
    });
    expect(timeline[21].awayGoals).toBe(1);
    expect(result.events).toEqual([goal, chance, card]);
  });

  it("includes stoppage-time goals and counts both teams scoring in the same minute", () => {
    const timeline = buildMatchTimeline(makeResult([
      { minute: 93, type: "goal", teamId: "home" },
      { minute: 93, type: "goal", teamId: "away" },
    ]));

    expect(timeline).toHaveLength(94);
    expect(timeline[92]).toMatchObject({ homeGoals: 0, awayGoals: 0 });
    expect(timeline[93]).toMatchObject({ homeGoals: 1, awayGoals: 1 });
  });
});
