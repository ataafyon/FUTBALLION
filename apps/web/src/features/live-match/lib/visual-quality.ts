import { isStrike, positionsAt } from "@futballion/match-motion";
import { actionAt, metresBetween, type MatchScript, type Side } from "@futballion/match-script";

const STEP_MS = 100;
const STOPPAGES = new Set(["goal", "celebration", "half_time", "full_time", "miss", "penalty_missed", "offside"]);
const SIDES = ["home", "away"] as const;

function percentile(values: number[], fraction: number) {
  return values.sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1] ?? null;
}

/** Hareket katmanından metre cinsinden ölçüm alır. Örneği olmayan ölçümler null döner. */
export function measureVisualQuality(script: MatchScript) {
  const strikes: number[] = [];
  const saves: number[] = [];
  const fouls: number[] = [];
  const shotTargets = new Set<number>();
  const lengths: number[] = [];
  const keeperDepths: number[] = [];
  const keeperOffsets: number[] = [];
  const kickoffCrossings: number[] = [];
  const flights = script.actions.flatMap((action) => {
    const { actor, ball, kind, t, duration, windupMs = 0 } = action;
    if (!ball || !isStrike(kind)) return [];
    const release = t + windupMs;
    const frame = positionsAt(script, release);
    if (actor && frame.players[actor]) strikes.push(metresBetween(frame.players[actor], frame.ball));
    if (kind === "shot" || kind === "header" || kind === "penalty") {
      // İki kaleyi aynı yöne çevir ve hedefleri 1 m aralıklarla say.
      shotTargets.add(Math.round(action.side === "away" ? 68 - ball.to.y : ball.to.y));
    }
    return [{ start: release, end: t + duration }];
  });

  const roster = new Map(script.players.map((player) => [player.id, player]));
  const active = new Set(roster.keys());
  const seen = new Set<string>();
  for (const { kind, actor, target } of script.actions) {
    if (kind !== "substitution") continue;
    if (target && !seen.has(target)) active.delete(target);
    if (actor) seen.add(actor);
    if (target) seen.add(target);
  }

  let actionIndex = 0;
  let flightIndex = 0;
  let orphan = 0;
  let openPlay = 0;
  let jump: number | null = null;
  let previous = positionsAt(script, 0).ball;

  function measureAction(index: number) {
    const action = script.actions[index]!;
    const { kind, actor, target, t, duration } = action;
    if (kind === "substitution" || kind === "red_card" || kind === "injury") {
      if (actor) active.delete(actor);
      if (kind === "substitution" && target && roster.has(target)) active.add(target);
    }
    if (kind !== "kickoff" && kind !== "save" && kind !== "foul") return;
    const at = kind === "foul" ? Math.min(t + duration / 2, script.actions[index + 1]?.t ?? Infinity) : t;
    const frame = positionsAt(script, at);
    const player = actor ? frame.players[actor] : undefined;
    if (kind === "save" && player) saves.push(metresBetween(player, frame.ball));
    if (kind === "foul" && player && target && frame.players[target]) {
      fouls.push(metresBetween(player, frame.players[target]));
    }
    if (kind === "kickoff") {
      let crossing = 0;
      for (const id of active) {
        if (id === actor) continue;
        const { side } = roster.get(id)!;
        const x = frame.players[id]!.x;
        crossing = Math.max(crossing, side === "home" ? x - 52.5 : 52.5 - x);
      }
      kickoffCrossings.push(crossing);
    }
  }

  for (let ms = 0; ms <= script.durationMs; ms += STEP_MS) {
    while (actionIndex < script.actions.length && script.actions[actionIndex]!.t <= ms) {
      measureAction(actionIndex++);
    }
    while (flights[flightIndex] && flights[flightIndex]!.end <= ms - STEP_MS) flightIndex++;
    const flight = flights[flightIndex];
    const { players, ball } = positionsAt(script, ms);
    if (ms && !(flight && flight.start < ms && flight.end > ms - STEP_MS)) {
      jump = Math.max(jump ?? 0, metresBetween(previous, ball));
    }
    previous = ball;
    const action = actionAt(script, ms);
    const preparingRestart = action?.setPiecePositions && ms < action.t + (action.windupMs ?? 0);
    if (!action || action.restart || preparingRestart || STOPPAGES.has(action.kind) || (flight && ms > flight.start && ms < flight.end)) continue;
    openPlay++;
    if ([...active].every((id) => metresBetween(players[id]!, ball) > 1.5)) orphan++;

    const outfield: Record<Side, number[]> = { home: [], away: [] };
    for (const id of active) {
      const { side, role } = roster.get(id)!;
      const { x, y } = players[id]!;
      if (role === "GK") {
        keeperDepths.push(Math.abs(x - (side === "home" ? 0 : 105)));
        keeperOffsets.push(Math.abs(y - 34));
      } else {
        outfield[side].push(x);
      }
    }
    for (const side of SIDES) {
      const xs = outfield[side];
      if (xs.length > 1) lengths.push(Math.max(...xs) - Math.min(...xs));
    }
  }
  while (actionIndex < script.actions.length) measureAction(actionIndex++);

  return {
    strikeP50: percentile(strikes, 0.5),
    strikeP90: percentile(strikes, 0.9),
    strikeMax: percentile(strikes, 1),
    orphanRatio: openPlay ? orphan / openPlay : null,
    ballJumpMax: jump,
    kickoffCrossingMax: percentile(kickoffCrossings, 1),
    teamLengthP90: percentile(lengths, 0.9),
    keeperDepthP90: percentile(keeperDepths, 0.9),
    keeperOffsetP90: percentile(keeperOffsets, 0.9),
    shotTargetCount: shotTargets.size,
    saveContactP90: percentile(saves, 0.9),
    foulContactP90: percentile(fouls, 0.9),
  };
}
