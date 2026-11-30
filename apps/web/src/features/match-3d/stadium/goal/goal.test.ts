import { DEMO_SCRIPT, type MatchScript } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { BALL_RADIUS, prepareGoalStaging, stagedGoalAt } from "../../../live-match/lib/staging";
import { CENTER, PITCH_LENGTH } from "../../scene/geometry";
import { BAR_HEIGHT, CORNERS, GOAL_LINES, goalPosts, netDepth, netWave, POST_RADIUS } from "./goal-layout";

describe("Stadyum kalesi ve köşe bayrakları", () => {
  it("iki kaleyi kale çizgisinin ortasına 7.32 × 2.44 m iç açıklıkla yerleştirir", () => {
    for (const line of GOAL_LINES) {
      const [left, right] = goalPosts(line);
      expect([left![0], right![0]]).toEqual([line, line]);
      expect((left![2] + right![2]) / 2).toBe(CENTER);
      expect(right![2] - left![2] - 2 * POST_RADIUS).toBeCloseTo(7.32);
      expect(BAR_HEIGHT - POST_RADIUS).toBeCloseTo(2.44);
    }
  });

  it("bayrakları dört saha köşesine yerleştirir", () => {
    expect(CORNERS).toEqual([[0, 0, 0], [0, 0, 68], [105, 0, 0], [105, 0, 68]]);
  });

  it("çarpmaya yakın köşeleri en az 30 cm gerer ve dalgayı 1.2 saniyede söndürür", () => {
    const impact = { line: PITCH_LENGTH, y: 1.1, z: 0.5, age: 40 };
    expect(netWave(1.2, 0.6, impact)).toBeGreaterThanOrEqual(0.3);
    expect(netWave(1.1, 3.5, impact)).toBeLessThan(0.01);
    expect(netWave(0, 0.5, impact)).toBe(0);
    expect(netWave(1.2, 0.6, { ...impact, age: 1200 })).toBe(0);
  });

  it("gol yolundan fileye ulaşır, çarpma üretir ve topu yere indirir", () => {
    const clips = prepareGoalStaging(DEMO_SCRIPT);
    const [clip] = clips;
    expect(clip).toBeDefined();
    const { start, hit, end } = clip!;
    expect(stagedGoalAt(clips, start - 1)).toBeUndefined();
    expect(stagedGoalAt(clips, hit - 1)?.impact).toBeUndefined();
    const contact = stagedGoalAt(clips, hit)!;
    expect(contact.impact?.line).toBe(PITCH_LENGTH);
    expect(contact.ball.y).toBe(33);
    expect(contact.ball.x - PITCH_LENGTH + BALL_RADIUS).toBeCloseTo(netDepth(contact.ball.z + BALL_RADIUS));
    expect(stagedGoalAt(clips, hit + 500)?.ball.z).toBe(0);
    expect(stagedGoalAt(clips, hit + 1200)?.impact).toBeUndefined();
    expect(stagedGoalAt(clips, end)).toBeUndefined();
  });

  it("top yolu olmayan deplasman golünü önceki şuttan sahneler", () => {
    const goal = DEMO_SCRIPT.actions.find((action) => action.kind === "goal")!;
    const script: MatchScript = { ...DEMO_SCRIPT, actions: [
      { ...goal, id: "shot", kind: "shot", side: "away", t: 0, duration: 400,
        ball: { from: { x: 12, y: 32 }, to: { x: -0.5, y: 35 }, height: 1 } },
      { ...goal, id: "goal", side: "away", t: 400, ball: undefined },
    ] };
    const clips = prepareGoalStaging(script);
    expect(stagedGoalAt(clips, 400)?.ball).toEqual({ x: -0.5, y: 35, z: 0 });
    expect(stagedGoalAt(clips, 580)?.impact).toMatchObject({ line: 0, z: -1 });
  });
});
