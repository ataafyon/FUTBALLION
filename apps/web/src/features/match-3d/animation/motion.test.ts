import { simulateMatch } from "@futballion/engine";
import { positionsAt } from "@futballion/match-motion";
import { DEMO_SCRIPT, type Side } from "@futballion/match-script";
import { expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../../demo-match/sample-teams";
import { prepareMatchScript } from "../../live-match-data/script";
import { locomotionPose } from "./index";

const degreesBetween = (a: number, b: number) =>
  Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 180 / Math.PI;

const seeds = [17, 42, 93, 169, 282, 631, 1079, 2026];
const rows = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((p, i) => ({
  id: p.id, club_id: team.id, last_name: p.name, shirt_number: i + 1, position: p.position,
})));

it.each(seeds)("maç tohumu %i ile topa tepki ve bakış sınırlarını korur", (seed) => {
  const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
  const { script } = prepareMatchScript("m" + seed, seed, result, DEMO_SCRIPT, rows);
  const outfield = script.players.filter(({ role }) => role !== "GK");
  let slow = 0;
  let lookingAtBall = 0;
  let backwardSteps = 0;
  let retreats = 0;
  let reversed = 0;
  let maxTurns = 0;
  let changes = 0;

  // Oynama sırası el değiştirdiğinde ilk 100 ms içindeki hedefleri karşılaştır.
  const boundaries = [...new Set(script.actions.flatMap(({ t, duration }) => [t, t + duration]))].sort((a, b) => a - b);
  let previousSide: Side | undefined;
  for (const time of boundaries) {
    const { possessionSide } = positionsAt(script, time);
    if (!possessionSide) continue;
    if (previousSide && previousSide !== possessionSide && time > 0) {
      changes++;
      const prior = positionsAt(script, time - 1).players;
      const turned = new Set<string>();
      for (const ms of [time, time + 50, time + 100]) {
        const after = positionsAt(script, ms).players;
        for (const { id } of outfield) {
          const a = prior[id]!.targetFacing;
          const b = after[id]!.targetFacing;
          if (a !== null && b !== null && degreesBetween(a, b) > 90) turned.add(id);
        }
      }
      maxTurns = Math.max(maxTurns, turned.size);
    }
    previousSide = possessionSide;
  }

  let before = positionsAt(script, 0);
  for (let ms = 100; ms <= script.durationMs; ms += 100) {
    const frame = positionsAt(script, ms);
    for (const { id, role } of outfield) {
      const player = frame.players[id]!;
      const previous = before.players[id]!;
      if (player.y < 0 || player.y > 68) continue;
      const ballFacing = Math.atan2(frame.ball.y - player.y, frame.ball.x - player.x);
      const gaze = degreesBetween(player.facing, ballFacing);
      if (player.speed < 2) {
        if (gaze <= 35) lookingAtBall++;
        slow++;
      }
      const dx = player.x - previous.x;
      const dy = player.y - previous.y;
      if (role === "DF" && player.speed < 4.5 && Math.hypot(dx, dy) > 0.01
        && degreesBetween(Math.atan2(dy, dx), ballFacing) > 100) {
        retreats++;
        if (player.backwardSpeed > 0) backwardSteps++;
        if (gaze > 120) reversed++;
      }
    }
    before = frame;
  }

  expect(changes).toBeGreaterThan(0);
  expect(maxTurns).toBeLessThanOrEqual(6);
  expect(slow).toBeGreaterThan(0);
  expect(lookingAtBall / slow).toBeGreaterThan(0.5);
  expect(retreats).toBeGreaterThan(0);
  expect(backwardSteps).toBeGreaterThan(0);
  expect(reversed / retreats).toBeLessThanOrEqual(0.2);
}, 30000);

it("geri adımda yürüyüş fazını ters yönde ilerletir", () => {
  const forward = locomotionPose(0.65, 1.5);
  const backward = locomotionPose(0.65, 1.5, 0, 0, 1.5);
  expect(backward.hipL).toBeCloseTo(-forward.hipL);
  expect(backward.kneeL).toBeCloseTo(forward.kneeR);
  expect(backward.torsoLean).toBeLessThan(0);
});
