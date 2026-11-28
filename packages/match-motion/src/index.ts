import type { MatchScript, PitchPoint, ScriptAction, ScriptPlayer } from "@futballion/match-script";

export interface PlayerPosition extends PitchPoint {
  /** +x ekseninden +y yönüne, radyan. */
  facing: number;
  /** Metre/saniye. */
  speed: number;
}

export interface MatchPositions {
  players: Record<string, PlayerPosition>;
  ball: PitchPoint & { z: number };
}

interface Frame {
  time: number;
  points: PitchPoint[];
}

interface Possession {
  owner?: string;
  point: PitchPoint;
  since: number;
}

const CENTER = { x: 52.5, y: 34 };
const MAX_SPEED = 8;
const STEP_MS = 100;
const CLEARANCE = 0.85;
const RECEIVE_MS = 350;
const STEERING_ANGLES = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2];
const receivingKinds = new Set(["kickoff", "pass", "long_ball", "corner", "free_kick"]);
const takingKinds = new Set(["save", "tackle", "interception", "dribble"]);
const strikingKinds = new Set(["shot", "header", "penalty"]);
const looseKinds = new Set(["goal", "miss", "penalty_missed", "half_time", "full_time", "offside"]);
const prepared = new WeakMap<MatchScript, ReturnType<typeof compile>>();

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

function between(a: PitchPoint, b: PitchPoint, p: number): PitchPoint {
  return { x: mix(a.x, b.x, p), y: mix(a.y, b.y, p) };
}

function ballAtFoot(possession: Possession, owner: PitchPoint | undefined, time: number): PitchPoint {
  if (!owner) return possession.point;
  const p = clamp((time - possession.since) / RECEIVE_MS, 0, 1);
  return between(possession.point, owner, p * p * (3 - 2 * p));
}

function lastAt<T>(items: readonly T[], time: number, timeOf: (item: T) => number): number {
  let low = 0;
  let high = items.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (timeOf(items[middle]!) <= time) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

function possessionAfter(action: ScriptAction, previous: Possession, end: number): Possession {
  const point = action.ball?.to ?? previous.point;
  if (receivingKinds.has(action.kind) && action.target)
    return { owner: action.target, point, since: end };
  if (takingKinds.has(action.kind)) return { owner: action.actor, point, since: end };
  if (action.ball || looseKinds.has(action.kind)) return { point, since: end };
  return previous;
}

function parking(player: ScriptPlayer, index: number): PitchPoint {
  return { x: CENTER.x + (index % 11 - 5) * 1.5, y: player.side === "home" ? -2 - 2 * Math.floor(index / 11) : 70 + 2 * Math.floor(index / 11) };
}

function destination(
  player: ScriptPlayer, home: PitchPoint, point: PitchPoint, actor: PitchPoint | undefined,
  action: ScriptAction | undefined, ball: PitchPoint, time: number, index: number,
): PitchPoint {
  if (action?.kind === "half_time" || action?.kind === "full_time")
    return { x: CENTER.x + (home.x - CENTER.x) * 0.45, y: player.side === "home" ? 2 : 66 };

  if (action?.kind === "celebration" && player.side === action.side && actor) {
    if (player.id === action.actor)
      return { x: player.side === "home" ? 102 : 3, y: actor.y < CENTER.y ? 3 : 65 };
    const angle = index * 2.4;
    return { x: actor.x + 2.5 * Math.cos(angle), y: actor.y + 2.5 * Math.sin(angle) };
  }

  if (action?.kind === "substitution" && player.id === action.target)
    return { x: CENTER.x, y: player.side === "home" ? 1 : 67 };

  if (action?.kind === "foul" && player.id === action.target) return point;
  if ((action?.kind === "yellow_card" || action?.kind === "injury") && player.id === action.actor)
    return point;
  if (action?.kind === "yellow_card" || action?.kind === "red_card") {
    return player.id === action.target ? point : home;
  }

  if (action && player.id === action.actor) {
    if (action.kind === "dribble" && action.ball) {
      const progress = clamp((time + 300 - action.t) / action.duration, 0, 1);
      return between(action.ball.from, action.ball.to, progress);
    }
    if (action.kind === "save" && action.ball) return action.ball.to;
    if (action.ball) return action.ball.from;
    if (takingKinds.has(action.kind) || receivingKinds.has(action.kind) || strikingKinds.has(action.kind)
      || action.kind === "foul") return ball;
  }
  if (action?.ball && player.id === action.target && receivingKinds.has(action.kind))
    return action.ball.to;

  const shift = player.role === "GK" ? 0.08 : 0.36;
  const attack = player.side === "home" ? 1 : -1;
  const support = action?.side && player.role !== "GK" ? (action.side === player.side ? 4 : -3) * attack : 0;
  return {
    x: home.x + (ball.x - CENTER.x) * shift + support,
    y: home.y + (ball.y - CENTER.y) * shift,
  };
}

function clearPath(start: PitchPoint, end: PitchPoint, before: PitchPoint[], after: PitchPoint[], index: number) {
  // İki oyuncunun ara karelerde de birbirine en çok yaklaştığı anı kontrol et.
  for (let other = 0; other < before.length; other++) {
    if (other === index) continue;
    const a = before[other]!;
    const b = after[other] ?? a;
    const x = start.x - a.x;
    const y = start.y - a.y;
    const dx = end.x - b.x - x;
    const dy = end.y - b.y - y;
    const length = dx * dx + dy * dy;
    const t = length > 0 ? clamp(-(x * dx + y * dy) / length, 0, 1) : 0;
    if ((x + t * dx) ** 2 + (y + t * dy) ** 2 < CLEARANCE ** 2 - 1e-9) return false;
  }
  return true;
}

function walk(start: PitchPoint, goal: PitchPoint, distance: number, before: PitchPoint[], after: PitchPoint[], index: number) {
  const dx = goal.x - start.x;
  const dy = goal.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length < 1e-9) return start;
  const step = Math.min(distance, length);
  const facing = Math.atan2(dy, dx);
  for (const turn of STEERING_ANGLES) {
    const next = {
      x: clamp(start.x + step * Math.cos(facing + turn), 0, 105),
      y: clamp(start.y + step * Math.sin(facing + turn), Math.min(0, start.y, goal.y), Math.max(68, start.y, goal.y)),
    };
    if (clearPath(start, next, before, after, index)) return next;
  }
  return start;
}

function compile(script: MatchScript) {
  const { players, actions } = script;
  const indices = new Map(players.map((player, index) => [player.id, index]));
  const homes = players.map((player) => player.home);
  const parked = players.map(parking);
  // Sözleşmede yedek listesi yok. İlk değişikliğinde oyuna giren oyuncu kenarda başlar.
  const firstChange = new Map<string, "in" | "out">();
  for (const action of actions) {
    if (action.kind !== "substitution") continue;
    if (action.actor && !firstChange.has(action.actor)) firstChange.set(action.actor, "out");
    if (action.target && !firstChange.has(action.target)) firstChange.set(action.target, "in");
  }
  const off = players.map((player) => firstChange.get(player.id) === "in");
  const initial: PitchPoint[] = [];
  players.forEach((_, i) => {
    const start = off[i] ? parked[i]! : homes[i]!;
    let point = start;
    for (let offset = 1; !clearPath(point, point, initial, [], -1); offset++) {
      point = { x: start.x, y: start.y + offset * (start.y > 34 ? -1 : 1) * CLEARANCE };
    }
    initial.push(point);
  });

  const frames: Frame[] = [{ time: 0, points: initial }];
  const possessions: Possession[] = [{ point: CENTER, since: 0 }];
  let before = initial;
  let time = 0;

  function advance(until: number, possession: Possession, action?: ScriptAction) {
    const actorIndex = action?.actor === undefined ? undefined : indices.get(action.actor);
    const ownerIndex = possession.owner === undefined ? undefined : indices.get(possession.owner);
    while (time < until) {
      const nextTime = Math.min(until, time + STEP_MS);
      const ball = action?.ball
        ? between(action.ball.from, action.ball.to, clamp((time - action.t) / action.duration, 0, 1))
        : ballAtFoot(possession, ownerIndex === undefined ? undefined : before[ownerIndex], time);
      const after: PitchPoint[] = [];
      players.forEach((player, i) => {
        const goal = off[i]
          ? parked[i]!
          : destination(player, homes[i]!, before[i]!, actorIndex === undefined ? undefined : before[actorIndex], action, ball, time, i);
        const bounded = off[i] ? goal : { x: clamp(goal.x, 0, 105), y: clamp(goal.y, 0, 68) };
        after.push(walk(before[i]!, bounded, (nextTime - time) * MAX_SPEED / 1000, before, after, i));
      });
      frames.push({ time: nextTime, points: after });
      before = after;
      time = nextTime;
    }
  }

  actions.forEach((action, i) => {
    const previous = possessions[i]!;
    advance(action.t, previous);
    const actor = action.actor === undefined ? undefined : indices.get(action.actor);
    const target = action.target === undefined ? undefined : indices.get(action.target);
    if (actor !== undefined && (action.kind === "substitution" || action.kind === "red_card")) off[actor] = true;
    if (target !== undefined && action.kind === "substitution") {
      off[target] = false;
      if (actor !== undefined) homes[target] = homes[actor]!;
    }
    const end = Math.min(action.t + action.duration, actions[i + 1]?.t ?? script.durationMs);
    advance(end, previous, action);
    const previousOwner = previous.owner === undefined ? undefined : indices.get(previous.owner);
    const updated = { ...previous, point: ballAtFoot(previous, previousOwner === undefined ? undefined : before[previousOwner], end) };
    const breaksPossession = action.ball || takingKinds.has(action.kind) || looseKinds.has(action.kind);
    const possession = possessionAfter(action, breaksPossession ? updated : previous, end);
    const owner = possession.owner === undefined ? undefined : indices.get(possession.owner);
    possessions.push(owner !== undefined && off[owner]
      ? { point: before[owner]!, since: end }
      : possession);
  });
  advance(script.durationMs, possessions[actions.length]!);
  return { frames, possessions };
}

/** İlk kareden önce hesaplamayı tamamlar. Oynatma boyunca senaryo nesnesi sabit tutulur. */
export function prepareMotion(script: MatchScript): void {
  if (!prepared.has(script)) prepared.set(script, compile(script));
}

/** x/y/z metre, ms oynatma zamanıdır. Aynı senaryo ve zaman aynı kareyi verir. */
export function positionsAt(script: MatchScript, ms: number): MatchPositions {
  prepareMotion(script);
  const { frames, possessions } = prepared.get(script)!;
  const time = clamp(Number.isNaN(ms) ? 0 : ms, 0, script.durationMs);
  const index = lastAt(frames, time, (frame) => frame.time);
  const from = frames[index]!;
  const to = frames[index + 1] ?? from;
  const elapsed = to.time - from.time;
  const progress = elapsed ? (time - from.time) / elapsed : 0;
  const actionIndex = lastAt(script.actions, time, (action) => action.t);
  const action = script.actions[actionIndex];
  const players: Record<string, PlayerPosition> = Object.create(null);
  script.players.forEach((player, i) => {
    const start = from.points[i]!;
    const end = to.points[i]!;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const moving = dx !== 0 || dy !== 0;
    players[player.id] = {
      ...between(start, end, progress),
      facing: moving ? Math.atan2(dy, dx) : player.side === "home" ? 0 : Math.PI,
      speed: elapsed ? Math.min(MAX_SPEED, Math.hypot(dx, dy) * 1000 / elapsed) : 0,
    };
  });

  if (action?.ball && time <= action.t + action.duration) {
    const p = clamp((time - action.t) / action.duration, 0, 1);
    return { players, ball: { ...between(action.ball.from, action.ball.to, p), z: 4 * action.ball.height * p * (1 - p) } };
  }
  const completed = !action || time >= action.t + action.duration;
  const possession = possessions[completed ? actionIndex + 1 : actionIndex]!;
  const owner = possession.owner === undefined ? undefined : players[possession.owner];
  const ball = ballAtFoot(possession, owner, time);
  return { players, ball: { x: ball.x, y: ball.y, z: 0 } };
}
