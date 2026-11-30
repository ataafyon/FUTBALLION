import type { MatchScript } from "@futballion/match-script";
import { CENTER, GOAL_HEIGHT, GOAL_WIDTH, PITCH_LENGTH } from "../../scene/geometry";
import { NET_WAVE_MS, netDepth, netWave, type GoalLine } from "./goal-layout";

const strikes = new Set(["shot", "header", "penalty", "free_kick"]);
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function goalClips(script: MatchScript, radius: number) {
  const speed = script.speed ?? 1;
  return script.actions.flatMap((goal, index) => {
    if (goal.kind !== "goal") return [];
    const previous = script.actions[index - 1];
    const shot = previous && strikes.has(previous.kind) ? previous : undefined;
    const path = goal.ball ?? shot?.ball;
    if (!path) return [];
    const line: GoalLine = goal.side === "home" ? PITCH_LENGTH : goal.side === "away" ? 0
      : path.to.x > PITCH_LENGTH / 2 ? PITCH_LENGTH : 0;
    const sign = line === 0 ? -1 : 1;
    const from = goal.ball ? path.from : path.to;
    const crossing = path.to.x === path.from.x ? 1 : clamp((line - path.from.x) / (path.to.x - path.from.x), 0, 1);
    const y = CENTER + clamp(path.to.y - CENTER, radius - GOAL_WIDTH / 2, GOAL_WIDTH / 2 - radius);
    const minimumHeight = radius + 0.24;
    const height = clamp(radius + 4 * path.height * crossing * (1 - crossing), minimumHeight, GOAL_HEIGHT - radius);
    const nextBall = script.actions.slice(index + 1).find((action) => action.ball && action.kind !== "celebration");
    const end = nextBall?.t ?? script.durationMs;
    const travel = goal.ball ? clamp(goal.duration * 0.45, 100 / speed, 450 / speed) : 180 / speed;
    const hit = goal.t + travel;
    const x = line + sign * (netDepth(height) - radius);
    return [{ start: goal.t, from, line, sign, y, height, x, hit, end, speed, radius }];
  });
}

export function goalVisualAt(clips: ReturnType<typeof goalClips>, time: number) {
  const clip = clips.findLast(({ start }) => time >= start);
  if (!clip || time >= clip.end) return;
  const { start, from, hit, x, y, height, line, sign, speed, radius } = clip;
  const age = (time - hit) * speed;
  if (age < 0) {
    const t = (time - start) / (hit - start);
    const travel = t * (2 - t);
    return { ball: { x: mix(from.x, x, travel), y: mix(from.y, y, travel), z: (height - radius) * travel } };
  }
  const drop = Math.min(1, age / 480);
  const z = (height - radius) * (1 - drop ** 2);
  const impact = { line, age, y: height, z: (y - CENTER) * sign };
  const bend = netWave(z + radius, impact.z, impact) * Math.max(0, 1 - age / 220);
  return {
    ball: { x: line + sign * (netDepth(z + radius) - radius + bend - 0.18 * drop), y, z },
    impact: age < NET_WAVE_MS ? impact : undefined,
  };
}
