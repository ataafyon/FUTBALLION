import { simulateMatch } from "@futballion/engine";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../../demo-match/sample-teams";
import { prepareMatchScript } from "../../live-match-data/script";
import { matchFrame } from "../../live-match/lib/clock";
import { cameraCues, createCameraTimeline } from "./replay-timeline";

const players = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((player, index) => ({
  id: player.id, club_id: team.id, last_name: player.name, shirt_number: index + 1, position: player.position,
})));

describe("gol tekrarı", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])("%i tohumlu maçın tekrarında skoru sabit tutar", (seed) => {
    const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
    const { script } = prepareMatchScript("m" + seed, seed, result, { home: DEMO_SCRIPT.home, away: DEMO_SCRIPT.away }, players);
    const frameAt = createCameraTimeline(script);
    let delay = 0;
    let goals = 0;
    script.actions.forEach((goal, index) => {
      if (goal.kind !== "goal") return;
      goals++;
      const goalEnd = goal.t + goal.duration;
      const ballReturn = script.actions[index + 1];
      expect(ballReturn?.restart).toBe("goal");
      const celebration = script.actions[index + 2]!;
      expect(celebration.kind).toBe("celebration");
      const resumeAt = celebration.t + celebration.duration;
      const startsAt = resumeAt + delay;
      const sceneStart = Math.max(0, goalEnd - 6000);
      const replayDuration = (goalEnd - sceneStart) * 2;
      expect(cameraCues(script).get(celebration)).toBe(goal.side === "home" ? 1 : -1);
      expect(frameAt(startsAt - 1).replayGoal).toBeUndefined();
      for (let elapsed = 0; elapsed < replayDuration; elapsed += 100) {
        const frame = frameAt(startsAt + elapsed);
        expect(frame.replayGoal).toBe(goal);
        expect(frame.sceneTimeMs).toBeCloseTo(sceneStart + elapsed / 2, 6);
        expect(frame.liveTimeMs).toBe(frameAt(startsAt).liveTimeMs);
        expect(matchFrame(script, frame.liveTimeMs).score).toEqual(goal.score);
      }
      delay += replayDuration;
      const resumed = frameAt(resumeAt + delay);
      expect(resumed.replayGoal).toBeUndefined();
      expect(resumed.liveTimeMs).toBeCloseTo(resumeAt, 6);
      expect(resumed.sceneTimeMs).toBe(resumed.liveTimeMs);
    });
    expect(goals).toBe(result.homeGoals + result.awayGoals);
    expect(matchFrame(script, frameAt(script.durationMs + delay).liveTimeMs).score)
      .toEqual({ home: result.homeGoals, away: result.awayGoals });
  });

  const goal = DEMO_SCRIPT.actions.find((action) => action.kind === "goal")!;
  const goalEnd = goal.t + goal.duration;

  it("canlıya yetişene kadar bekler ve 4× oynatmada bile tekrarı yarı hızda gösterir", () => {
    const script = { ...DEMO_SCRIPT, actions: [goal] };
    const frameAt = createCameraTimeline(script, { rate: 4, availableFrom: 0 });
    expect(frameAt(goalEnd - 1).replayGoal).toBeUndefined();
    expect(frameAt(goalEnd + 2000)).toEqual({
      liveTimeMs: goalEnd, sceneTimeMs: goalEnd - 5000, replayGoal: goal,
    });
  });

  it("sarma hedefindeki ve önceki golleri atlar", () => {
    const frameAt = createCameraTimeline(DEMO_SCRIPT, { from: goalEnd });
    expect(frameAt(0)).toEqual({ liveTimeMs: goalEnd, sceneTimeMs: goalEnd });
  });

  it("canlı yayında gol sevinci sunucudan gelene kadar tekrar eklemez", () => {
    const ballReturn = { ...goal, kind: "dribble", restart: "goal", t: goalEnd, duration: 2300 } as const;
    const frameAt = createCameraTimeline({ ...DEMO_SCRIPT, actions: [goal, ballReturn] }, { waitForCelebration: true });
    expect(frameAt(goalEnd + 500)).toEqual({ liveTimeMs: goalEnd + 500, sceneTimeMs: goalEnd + 500 });
  });

  it("erken gollerde sahne saatini sıfırdan başlatır", () => {
    const frameAt = createCameraTimeline({ ...DEMO_SCRIPT, actions: [{ ...goal, t: 0 }] });
    expect(frameAt(goal.duration).sceneTimeMs).toBe(0);
    expect(frameAt(goal.duration * 3)).toEqual({ liveTimeMs: goal.duration, sceneTimeMs: goal.duration });
  });
});
