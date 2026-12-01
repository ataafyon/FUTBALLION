import { simulateMatch } from "@futballion/engine";
import { isStrike, positionsAt } from "@futballion/match-motion";
import { actionAt, buildScript, DEMO_SCRIPT, metresBetween, type ScriptAction } from "@futballion/match-script";
import { expect, it } from "vitest";
import { ballRelease, stagedBallAt } from "./staging";

const percentile = (samples: number[], fraction: number) =>
  [...samples].sort((a, b) => a - b)[Math.ceil(samples.length * fraction) - 1]!;
const stoppage = (action?: ScriptAction) => action &&
  ["goal", "celebration", "half_time", "full_time", "miss", "penalty_missed"].includes(action.kind);
const flight = (action: ScriptAction, ms: number) => action.ball && isStrike(action.kind)
  && ms > action.t + (action.windupMs ?? 0) && ms < action.t + action.duration;

it("motor senaryolarında vuruşu, karşılamayı ve kesintisiz hareketi doğrular", () => {
  const lineup = (side: "home" | "away") => DEMO_SCRIPT.players.filter((p) => p.side === side)
    .map(({ id, name, role }) => ({ id, name, position: role, rating: 50 }));
  const home = { id: "h", name: "H", lineup: lineup("home") };
  const away = { id: "a", name: "A", lineup: lineup("away") };
  const contacts = new Map<string, number[]>();
  const receivers: number[] = [];
  let orphan = 0;
  let total = 0;
  let longestJump = 0;
  let fastest = 0;
  for (const seed of [1, 2, 3, 42, 158, 5, 7, 19, 73, 271]) {
    const script = buildScript(simulateMatch(home, away, seed), DEMO_SCRIPT, DEMO_SCRIPT.players, seed);
    let endpoint = script.actions[0]?.ball?.from;
    for (const action of script.actions) {
      if (action.ball) {
        if (!action.setPiecePositions) expect(action.ball.from).toEqual(endpoint);
        endpoint = action.ball.to;
      }
      if (!action.ball || !action.actor || !isStrike(action.kind)) continue;
      const frame = positionsAt(script, action.t + (action.windupMs ?? 0));
      const samples = contacts.get(action.kind) ?? [];
      const distance = metresBetween(frame.players[action.actor]!, frame.ball);
      const release = ballRelease(script, action);
      expect(release?.ms, JSON.stringify({ seed, action, distance })).toBe(action.t + action.windupMs!);
      expect(stagedBallAt(script, action, release!.ms, frame.ball, release)).toEqual(release!.contact);
      samples.push(distance);
      contacts.set(action.kind, samples);
      if (action.setPiecePositions) {
        const before = action.t - 0.000001;
        const preceding = actionAt(script, before);
        const renderedBefore = stagedBallAt(script, preceding, before, positionsAt(script, before).ball, ballRelease(script, preceding));
        const start = positionsAt(script, action.t).ball;
        expect(metresBetween(renderedBefore, stagedBallAt(script, action, action.t, start, release)), action.id)
          .toBeLessThanOrEqual(0.5);
        if (action.kind === "corner") {
          const settled = release!.ms - 3000 / (script.speed ?? 1);
          expect(metresBetween(positionsAt(script, settled).ball, action.ball.from), action.id).toBeLessThan(0.01);
        }
      }
      if (action.target) {
        const arrival = positionsAt(script, action.t + action.duration);
        receivers.push(metresBetween(arrival.players[action.target]!, action.ball.to));
      }
    }
    const strikes = script.actions.filter((action) => action.ball && isStrike(action.kind));
    let strikeIndex = 0;
    let previous = positionsAt(script, 0);
    for (let ms = 0; ms < script.durationMs; ms += 100) {
      const frame = positionsAt(script, ms);
      if (ms) for (const [id, player] of Object.entries(frame.players)) {
        fastest = Math.max(fastest, player.speed, metresBetween(previous.players[id]!, player) * 10);
      }
      const action = actionAt(script, ms);
      while (strikes[strikeIndex] && strikes[strikeIndex]!.t + strikes[strikeIndex]!.duration <= ms - 100) {
        strikeIndex++;
      }
      const strike = strikes[strikeIndex];
      const liningUp = action?.setPiecePositions && ms <= action.t + (action.windupMs ?? 0);
      if (ms && !liningUp && !(strike && ms > strike.t + (strike.windupMs ?? 0))) {
        longestJump = Math.max(longestJump, metresBetween(previous.ball, frame.ball));
      }
      previous = frame;
      if (!action || liningUp || stoppage(action) || flight(action, ms)) continue;
      total++;
      if (Object.values(frame.players).every((player) => metresBetween(player, frame.ball) > 1.5)) orphan++;
    }
  }

  expect([...contacts.keys()].sort()).toEqual([
    "corner", "free_kick", "header", "kickoff", "long_ball", "pass", "penalty", "shot",
  ]);
  for (const [kind, samples] of contacts) {
    expect(percentile(samples, 0.5), kind).toBeLessThanOrEqual(0.6);
    expect(percentile(samples, 0.9), kind).toBeLessThanOrEqual(1.2);
    expect(Math.max(...samples), kind).toBeLessThanOrEqual(2.5);
  }
  expect(percentile(receivers, 0.9)).toBeLessThanOrEqual(1.5);
  expect(orphan / total).toBeLessThan(0.03);
  expect(longestJump).toBeLessThanOrEqual(4);
  expect(fastest).toBeLessThanOrEqual(8.5);
}, 20_000);
