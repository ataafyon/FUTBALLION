import { approachMs, formationPosition, inPenaltyArea, metresBetween, PITCH_CENTER as CENTER, withinPitch } from "../formation";
import { createRng } from "@futballion/engine";
import { PITCH_BANDS, PITCH_LANES, type MatchEvent, type MatchResult, type PassingStyle, type PlayStyle, type Zone } from "@futballion/shared";
import type { ActionKind, BallPath, MatchScript, PitchPoint, ScriptAction, ScriptPlayer, Side, TeamInfo } from "../types";

type Draft = Omit<ScriptAction, "id" | "t" | "minute">;
type Teams = Record<Side, TeamInfo>;
/** Takım eğilimi (GÖR-08): sakin oyunda pas boyu ve oyun yönü seçimini ağırlıklandırır. */
export type QuietTendency = { passing?: PassingStyle; style?: PlayStyle };
type BuildOptions = { speed?: number; matchId?: string; tendencies?: Partial<Record<Side, QuietTendency>> };

const opponent = (side: Side): Side => side === "home" ? "away" : "home";
/** Kanat koridorları: sahanın dış beşte biri. */
const wingY = (y: number) => y < 68 / PITCH_LANES || y > 68 - 68 / PITCH_LANES;
const pitch = (side: Side, x: number, y: number): PitchPoint =>
  side === "home" ? { x, y } : { x: 105 - x, y: 68 - y };
const zoneOf = (event?: MatchEvent) => {
  const zone = (event as (MatchEvent & { zone?: Zone }) | undefined)?.zone;
  if (zone && Number.isInteger(zone.band) && zone.band >= 0 && zone.band < PITCH_BANDS
    && Number.isInteger(zone.lane) && zone.lane >= 0 && zone.lane < PITCH_LANES) return zone;
};
const zonePoint = (side: Side, zone: Zone) =>
  pitch(side, (zone.band + 0.5) * 105 / PITCH_BANDS, (zone.lane + 0.5) * 68 / PITCH_LANES);

const cornerPoint = (side: Side, near: PitchPoint) =>
  pitch(side, 104.65, pitch(side, near.x, near.y).y <= 34 ? 0.35 : 67.65);

function setPieceFormation(
  players: ScriptPlayer[], kind: "corner" | "free_kick" | "penalty" | "goal_kick",
  side: Side, ball: PitchPoint, taker?: ScriptPlayer, receiver?: ScriptPlayer, landing?: PitchPoint,
): Record<string, PitchPoint> {
  const defending = opponent(side);
  const goal = pitch(side, 105, 34);
  const range = metresBetween(ball, goal);
  const wall = kind === "free_kick" && Math.abs(goal.x - ball.x) < 35
    && Math.abs(ball.y - goal.y) <= 12 && range > 9.15
    ? players.filter((p) => p.side === defending && p.role !== "GK")
      .sort((a, b) => metresBetween(a.home, ball) - metresBetween(b.home, ball)).slice(0, 3)
      .sort((a, b) => a.home.y - b.home.y)
    : [];
  const cornerSlots = (attacks: boolean) => Array.from({ length: 12 }, (_, i) =>
    pitch(side, (attacks ? 91 : 93) + 4 * Math.floor(i / 6), (attacks ? 19 : 21) + (i % 6) * 5.5))
    .filter((point) => !landing || metresBetween(point, landing) >= 1.5);
  const runners = kind === "corner" ? cornerSlots(true) : [];
  const markers = kind === "corner" ? cornerSlots(false) : [];
  let attackers = 0;
  let defenders = 0;
  return Object.fromEntries(players.map((player) => {
    if (player === taker) return [player.id, ball];
    const attacks = player.side === side;
    const support = formationPosition(player, player.home, ball, side);
    if (player.role === "GK") {
      return [player.id, !attacks && (kind === "corner" || kind === "penalty") ? goal : support];
    }
    if (kind === "corner") {
      if (player === receiver && landing) return [player.id, landing];
      const slot = attacks ? runners[attackers++] : markers[defenders++];
      if (slot && (!attacks || attackers <= (receiver ? 4 : 5))) return [player.id, slot];
      return [player.id, { ...support, x: pitch(side, Math.min(85, pitch(side, support.x, support.y).x), 34).x }];
    }
    if (kind === "penalty") {
      const index = attacks ? attackers++ : defenders++;
      return [player.id, pitch(side, (attacks ? 81 : 84) - 3 * Math.floor(index / 5), 18 + (index % 5) * 8)];
    }
    if (kind === "goal_kick" && !attacks) {
      const local = pitch(side, support.x, support.y);
      return [player.id, pitch(side, Math.max(19, local.x), local.y)];
    }
    if (player === receiver && landing) return [player.id, landing];
    const slot = wall.indexOf(player);
    if (slot < 0) return [player.id, support];
    const dx = (goal.x - ball.x) / range;
    const dy = (goal.y - ball.y) / range;
    const offset = (slot - (wall.length - 1) / 2) * 0.98;
    return [player.id, { x: ball.x + dx * 9.15 - dy * offset, y: ball.y + dy * 9.15 + dx * offset }];
  }));
}

function shotOrigin(side: Side, kind: ActionKind, zone: Zone | undefined, aim: PitchPoint, anchor: PitchPoint): PitchPoint {
  if (kind === "penalty") return pitch(side, 94, 34);
  if (kind === "header") {
    const y = Math.max(25, Math.min(43, aim.y));
    return inPenaltyArea({ ...aim, y }, opponent(side), 2);
  }
  if (!zone) return anchor;
  const local = pitch(side, anchor.x, anchor.y);
  const band = 105 / PITCH_BANDS;
  const lane = 68 / PITCH_LANES;
  const minX = zone.band * band + 0.1;
  const maxX = (zone.band + 1) * band - 0.1;
  const laneY = Math.max(zone.lane * lane + 0.1, Math.min((zone.lane + 1) * lane - 0.1, local.y));
  if (zone.band !== 4) return pitch(side, Math.max(minX, Math.min(maxX, local.x)), laneY);
  // Uzak şutlarda koridoru koruyarak kale merkezine 18–30 m mesafede kal.
  const y = Math.max(12, Math.min(56, laneY));
  const lateral = (y - 34) ** 2;
  const lower = Math.max(minX, 105 - Math.sqrt(30 ** 2 - lateral));
  const upper = Math.min(maxX, 105 - Math.sqrt(Math.max(0, 18 ** 2 - lateral)));
  return pitch(side, Math.max(lower, Math.min(upper, local.x)), y);
}

function shotPath(
  side: Side, kind: ActionKind, from: PitchPoint, outcome: "goal" | "miss", rng: () => number,
): BallPath {
  const startZ = kind === "header" ? 2.1 : 0;
  const grazedPost = outcome === "miss" && rng() < 0.12;
  const wide = outcome === "miss" && (grazedPost || kind === "header" || rng() < 0.7);
  const y = wide ? 34 + (rng() < 0.5 ? -1 : 1) * (grazedPost ? 3.92 : 4.05 + rng() * 3.5)
    : 30.8 + rng() * 6.4;
  const z = kind === "header" ? 0.1 + rng() * 1.6
      : outcome === "miss" && !wide ? 2.65 + rng() * 0.95 : 0.1 + rng() * 2.1;
  const range = metresBetween(from, pitch(side, 105, 34));
  const arc = kind === "header" ? 0 : kind === "penalty" ? 0.1
    : range >= 18 ? 0.35 + rng() * 0.5 : 0.1 + rng() * 0.25;
  const depth = outcome === "goal" ? 2 : 3 + rng() * 5;
  const line = pitch(side, 105, y);
  const distanceToLine = Math.abs(line.x - from.x);
  const impactProgress = outcome === "goal" ? 0.9 : 1;
  // Aut sonrası kale vuruşu için top kale alanına yerleştirilir.
  // File dibinde duran topun merkezi, ağın ilk temas noktasından öndedir.
  const to = outcome === "miss" ? pitch(side, 101, 34) : pitch(side, 106.428, y);
  const netImpact = outcome === "goal" ? { ...pitch(side, 107, y), z: z * 0.85, progress: impactProgress } : undefined;
  const slope = (y - pitch(side, from.x, from.y).y) / distanceToLine;
  const room = Math.sqrt(Math.max(0, 8 ** 2 - depth ** 2));
  const lateralTravel = Math.max(-room, Math.min(room, depth * (grazedPost ? Math.sign(y - 34) * 0.65 : slope)));
  const stop = outcome === "miss" ? pitch(side, 105 + depth, y + lateralTravel) : undefined;
  const firstLength = metresBetween(from, line);
  const crossing = { ...line, z, progress: impactProgress * firstLength / (firstLength + metresBetween(line, stop ?? netImpact ?? to)) };
  const peakAt = arc === 0 ? 0 : Math.max(0, Math.min(1, (z - startZ + 4 * arc) / (8 * arc)));
  const height = Math.max(startZ, z, startZ + (z - startZ) * peakAt + 4 * arc * peakAt * (1 - peakAt));
  return { from, to, height, shot: { startZ, arc, crossing,
    ...(netImpact && { netImpact }), ...(grazedPost && { grazedPost: true }), ...(stop && { stop }) } };
}

function keeperContact(side: Side, from: PitchPoint, keeper: PitchPoint, rng: () => number): PitchPoint {
  const origin = pitch(side, from.x, from.y);
  const range = Math.max(0.2, 105 - origin.x);
  const depth = Math.min(2.4, range / 2, 1.8 * range / Math.max(1.8, Math.abs(origin.y - 34)));
  const fraction = depth / range;
  const keeperY = pitch(side, keeper.x, keeper.y).y;
  const centre = 34 + (origin.y - 34) * fraction;
  const width = 3.2 * (1 - fraction);
  const reachableCentre = Math.max(centre - width, Math.min(centre + width, keeperY));
  const minY = Math.max(centre - width, reachableCentre - 3.5);
  const maxY = Math.min(centre + width, reachableCentre + 3.5);
  return pitch(side, 105 - depth, minY + (maxY - minY) * rng());
}

function kickoffFormation(
  players: ScriptPlayer[], side: Side, actor: ScriptPlayer | undefined, receiver: ScriptPlayer | undefined, aim: PitchPoint,
): Record<string, PitchPoint> {
  const occupied = [CENTER, aim];
  return Object.fromEntries(players.map((player) => {
    if (player === actor) return [player.id, CENTER];
    if (player === receiver) return [player.id, aim];
    const sign = player.side === "home" ? -1 : 1;
    const home = formationPosition(player, player.home, CENTER);
    const y = withinPitch(home).y;
    const circle = player.side === side ? 0 : 9.65;
    const inset = Math.max(0.7, Math.sqrt(Math.max(0, circle ** 2 - (y - CENTER.y) ** 2)));
    let x = player.role === "GK" ? CENTER.x + sign * 50.5
      : CENTER.x + sign * Math.max(inset, sign * (home.x - CENTER.x));
    while (occupied.some((point) => metresBetween(point, { x, y }) < 1.3)) x += sign * 1.3;
    const point = { x, y };
    occupied.push(point);
    return [player.id, point];
  }));
}

const shotKinds = new Set<ActionKind>(["shot", "header", "penalty"]);
/** Sakin oyunun topu yönlendirdiği önemli anlar. */
const steeringEvents = new Set<MatchEvent["type"]>(["goal", "chance", "penalty_missed", "corner", "free_kick", "penalty"]);
const QUIET_MS = 2000;
const QUIET_WINDUP_MS = 350;
const QUIET_PASS = { min: 5, max: 38 };
const QUIET_STEER_MINUTES = 2;
const quietPassSpeed = (length: number) => Math.min(24, 12 + length * 0.3);
const timedKicks = new Set<ActionKind>(["pass", "long_ball", "kickoff", "corner", "free_kick"]);

/**
 * Oyuncu listesi, motor olaylarındaki kimlikleri kullanan ilk 11'leri içerir.
 * speed=2 oynatma süresini yarıya indirir. matchId verilmezse takımlar ve seed kullanılır.
 */
export function buildScript(
  result: MatchResult,
  teams: Teams,
  players: readonly ScriptPlayer[],
  seed: number,
  { speed = 1, matchId = `${result.homeTeamId}:${result.awayTeamId}:${seed}`, tendencies = {} }: BuildOptions = {},
): MatchScript {
  if (!Number.isFinite(speed) || speed <= 0 || !Number.isFinite(2000 / speed)) {
    throw new RangeError("Oynatma hızı pozitif ve sonlu olmalı.");
  }

  const rng = createRng(seed);
  const shotRng = createRng(seed ^ 0x272);
  const saveRng = createRng(seed ^ 0x273);
  // Sakin oyun ayrı bir sayı akışı kullanır; önemli anların görüntüsü bundan etkilenmez.
  const quietRng = createRng(seed ^ 0x2b8);
  const throwRng = createRng(seed ^ 0x276);
  let quietUntilThrow = 1 + Math.floor(throwRng() * 8);
  const events = [...result.events].sort((a, b) => a.minute - b.minute);
  const eventMinutes = new Set(events.map(({ minute }) => minute));
  const lastMinute = Math.max(90, events.at(-1)?.minute ?? 90);
  const incomingIds = new Set(events.flatMap(({ type, replacementId }) =>
    type === "substitution" && replacementId ? [replacementId] : []));
  const roster = new Map(players.map((player) => [player.id, player]));
  const active = {
    home: players.filter((player) => player.side === "home" && !incomingIds.has(player.id)),
    away: players.filter((player) => player.side === "away" && !incomingIds.has(player.id)),
  };
  const actions: ScriptAction[] = [];
  const drafts: Draft[] = [];
  let score = { home: 0, away: 0 };
  let position = CENTER;
  let holder: ScriptPlayer | undefined;
  let elapsed = 0;
  let redExitDeadline = 0;
  let restartSide: Side | undefined;
  let secondHalfPending = false;
  let tunnelStepSeconds = 4;
  let previousHolder: ScriptPlayer | undefined;

  const expected = new Map(players.map((player) => [player.id, player.home]));
  const at = (player: ScriptPlayer) => expected.get(player.id) ?? player.home;
  const shape = (player: ScriptPlayer, ball: PitchPoint, side: Side | null) =>
    formationPosition(player, player.home, ball, side);

  function nearest(side: Side, point: PitchPoint, excluded?: ScriptPlayer, outfield = false) {
    return active[side].filter((player) => player !== excluded && (player.role !== "GK" || (!outfield && metresBetween(point, inPenaltyArea(point, side)) < 0.01))).reduce<ScriptPlayer | undefined>(
      (best, player) => !best || metresBetween(at(player), point) < metresBetween(at(best), point) ? player : best,
      undefined,
    );
  }

  function emit(
    kind: ActionKind,
    side: Side | null,
    commentary: string,
    seconds: number,
    actor?: ScriptPlayer,
    target?: ScriptPlayer,
    to?: PitchPoint,
    height = 0,
    highlight = true,
    path?: BallPath,
    shotSpeed = 28,
    setup?: Record<string, PitchPoint>,
    restartFrom = position,
  ) {
    if (kind === "goal" && side) score = { ...score, [side]: score[side] + 1 };
    const distance = to ? metresBetween(to, position) : 0;
    const shot = shotKinds.has(kind);
    const kick = shot || timedKicks.has(kind);
    const metresPerSecond = shot ? shotSpeed : kick ? (kind === "pass" || !height ? 17 : 21.5) : kind === "save" ? 21.5 : 6;
    const crossing = path?.shot?.crossing;
    const stop = path?.shot?.stop;
    const flightDistance = crossing && stop
      ? metresBetween(position, crossing) + metresBetween(crossing, stop) : distance;
    const travel = Math.max(kind === "save" ? 350 : 1, Math.round(flightDistance / metresPerSecond * 1000));
    const lastDraft = drafts.at(-1);
    const previous = lastDraft ?? actions.at(-1);
    const takeover = kind === "interception" || kind === "tackle";
    const lead = takeover && previous && previous.actor !== actor?.id && previous.target !== actor?.id
      && previous.kind !== "dribble" ? Math.min(2200, previous.duration * (lastDraft ? 1 : speed)) : 0;
    const actorDistance = actor ? metresBetween(at(actor), position) : 0;
    const approachMargin = shot ? (actor === holder ? 1.75 : 3.5) : 1;
    const actorRun = actor && (actor !== holder || shot)
      ? approachMs(actorDistance + approachMargin) - lead : 0;
    const receiverRun = target && to ? approachMs(metresBetween(at(target), to) + 1) : 0;
    const saveRun = shot && target && to
      ? Math.max(approachMs(metresBetween(at(target), to) + 1),
        1000 * (metresBetween(at(target), to) / 4 + 0.8)) - travel : 0;
    const keeperDelivery = actor?.role === "GK" && !shot && path?.shot;
    const touchlineRestart = setup && kind === "pass" && (position.y === 0 || position.y === 68);
    const minimumWindup = touchlineRestart ? 1200 : keeperDelivery ? 120 : kind === "long_ball" ? 850 : 650;
    const receiverWindup = shot && target ? 0 : receiverRun - travel + (keeperDelivery ? 0 : 300);
    const setupRun = setup ? Math.max(0, ...[...active.home, ...active.away]
      .map((player) => approachMs(metresBetween(at(player), setup[player.id]!) + 4) * 1.18)) : 0;
    const settle = kind === "corner" ? 3000 : 0;
    const restartRun = setup ? metresBetween(restartFrom, position) * 100 : 0;
    const windup = kick ? Math.ceil(highlight ? Math.max(kind === "corner" ? 4000 : minimumWindup,
      actorRun, receiverWindup, saveRun, Math.max(setupRun, restartRun) + settle) : 350)
      : kind === "dribble" && highlight ? Math.ceil(approachMs(distance) - travel) : 0;
    // Koşu süresini vuruş hazırlığına ekle, topun hareket hızı aynı kalsın.
    const duration = takeover
      ? Math.max(seconds * 1000, Math.ceil(actorRun))
      : highlight && distance > 0 && kind !== "celebration" && kind !== "half_time" ? windup + travel : seconds * 1000;
    drafts.push({
      kind, side, commentary, duration, score, highlight,
      ...(to && (kick || windup > 0) && { windupMs: distance > 0 ? windup : 0 }),
      ...(kind === "foul" && { windupMs: duration / 2 }),
      ...(actor && { actor: actor.id }),
      ...(target && { target: target.id }),
      ...(path ? { ball: path } : to && distance > 0 && { ball: { from: position, to, height } }),
      ...(setup && { setPiecePositions: setup }),
    });
    for (const player of [...active.home, ...active.away]) {
      const start = setup?.[player.id] ?? at(player);
      let end = shape(player, to ?? position, side);
      if (player === actor && (kick || takeover || kind === "dribble" || kind === "save"))
        end = kind === "dribble" ? to ?? position : position;
      else if (player === target && to && (kick || kind === "save")) end = to;
      else if (player === holder && kind !== "half_time" && kind !== "celebration") end = position;
      else if ((kind === "half_time" || kind === "celebration") && player.side === restartSide)
        end = shape(player, CENTER, null);
      else if (kind === "half_time")
        end = { x: CENTER.x + (player.home.x - CENTER.x) * 0.45, y: player.side === "home" ? 2 : 66 };
      else if (kind === "celebration" && player.side === side && actor)
        end = { x: side === "home" ? 102 : 3, y: at(actor).y < 34 ? 3 : 65 };
      if (kind === "foul" && (player === actor || player === target)) end = position;
      if ((kind === "yellow_card" || kind === "red_card") && (player === actor || player === target)) end = start;
      if (player.role === "GK") end = inPenaltyArea(end, player.side, 0.05);
      const estimate = setup ? travel : player === actor ? duration + lead : duration;
      const fraction = Math.min(1, estimate * 0.005 / Math.max(0.01, metresBetween(start, end)));
      expected.set(player.id, { x: start.x + (end.x - start.x) * fraction, y: start.y + (end.y - start.y) * fraction });
    }
    if (to) position = to;
  }

  function pass(side: Side, receiver: ScriptPlayer | undefined, to: PitchPoint, kind?: "kickoff" | "corner" | "free_kick",
    kicker = holder, setup?: Record<string, PitchPoint>, commentary?: string, restartFrom = position) {
    const long = metresBetween(position, to) > 24;
    const action = kind ?? (long ? "long_ball" : "pass");
    const lines = { kickoff: "Santra yapıldı.", corner: "Korner", free_kick: "Serbest vuruş kullanıldı.",
      long_ball: "Topu ileriye gönderdi.", pass: "Pasını verdi." };
    emit(action, side, commentary ?? lines[action], 2, kicker, receiver, to, action === "corner" ? 4 : long ? 3 : 0,
      true, undefined, undefined, setup, restartFrom);
    holder = receiver;
  }

  function cornerKick(side: Side, near: PitchPoint, aim: PitchPoint, receiver?: ScriptPlayer, actor?: ScriptPlayer) {
    const previous = position;
    position = cornerPoint(side, near);
    const taker = actor ?? nearest(side, position, receiver, true) ?? receiver;
    const setup = setPieceFormation([...active.home, ...active.away], "corner", side, position, taker, receiver, aim);
    pass(side, receiver, aim, "corner", taker, setup, undefined, previous);
  }

  function restartAfterMiss(side: Side, stop: PitchPoint) {
    position = pitch(side, 5.5, 34);
    const kicker = active[side].find((player) => player.role === "GK") ?? nearest(side, position);
    const aim = pitch(side, 35, 34);
    const receiver = nearest(side, aim, kicker);
    const outlet = receiver ? shape(receiver, position, side) : aim;
    const ready = receiver ? at(receiver) : outlet;
    const lead = { x: (outlet.x + ready.x) / 2, y: (outlet.y + ready.y) / 2 };
    const setup = setPieceFormation([...active.home, ...active.away], "goal_kick", side, position, kicker, receiver, lead);
    pass(side, receiver, lead, "free_kick", kicker, setup, "Kale vuruşu.", stop);
  }

  function kickoff(side: Side) {
    holder = undefined;
    position = CENTER;
    const actor = nearest(side, CENTER, undefined, true);
    const receiver = nearest(side, CENTER, actor, true);
    const aim = pitch(side, 51, 36);
    const restart = secondHalfPending ? "half_time" : restartSide ? "goal" : undefined;
    if (restart) {
      // Oyuncular gol anonsu sırasında santra dizilişine dönmeye başlar.
      drafts.push({ kind: "dribble", restart, side, commentary: "", highlight: false,
        duration: restart === "goal" ? 11_100 : 4000, score });
    }
    const formation = kickoffFormation([...active.home, ...active.away], side, actor, receiver, aim);
    if (actor) expected.set(actor.id, CENTER);
    if (receiver) expected.set(receiver.id, aim);
    pass(side, receiver, aim, "kickoff", actor);
    drafts.at(-1)!.kickoffPositions = formation;
    for (const [id, point] of Object.entries(formation)) expected.set(id, point);
    restartSide = undefined;
    secondHalfPending = false;
  }

  function gain(side: Side) {
    if (holder?.side === side) return;
    const player = nearest(side, position);
    emit("interception", side, "Araya girdi, topu aldı.", 0.65, player, holder);
    holder = player;
  }

  function carry(side: Side, to: PitchPoint, highlight = true) {
    const keeperSide = holder?.role === "GK" ? holder.side : undefined;
    if (keeperSide && metresBetween(position, inPenaltyArea(position, keeperSide)) > 0) return;
    const destination = keeperSide ? inPenaltyArea(to, keeperSide, 0.05) : to;
    emit("dribble", side, highlight ? "Topla ilerliyor." : "", 2, holder, undefined, destination, 0, highlight);
  }

  function keeperSave(keeper: ScriptPlayer, power: number) {
    const side = keeper.side;
    const catching = saveRng() < 0.78 - power * 0.48;
    const corner = !catching && saveRng() < 0.15;
    const end = catching ? position : corner
      ? { x: side === "home" ? -0.3 : 105.3, y: position.y < 34 ? 0.3 : 67.7 }
      : pitch(side, 6 + saveRng() * 5, position.y + (saveRng() - 0.5) * 8);
    const home = !catching ? nearest("home", end, undefined, true) : undefined;
    const away = !catching ? nearest("away", end, undefined, true) : undefined;
    const collector = corner ? (side === "home" ? away : home)
      : home && away ? (metresBetween(at(home), end) <= metresBetween(at(away), end) ? home : away) : home ?? away;
    const arc = catching ? 0 : corner ? 0.35 : 0.55;
    emit("save", side, catching ? "Kaleci topu tuttu." : "Kaleci topu çeldi.", 2, keeper, collector, end,
      1.2, true, { from: position, to: end, height: 1.2, shot: { startZ: 1.2, arc } });
    holder = catching ? keeper : collector;
    const nextSide = corner ? opponent(side) : holder?.side ?? side;
    const volley = catching && saveRng() < 0.5;
    const outlet = pitch(nextSide, corner ? 94 : volley ? 26 : 12, 34);
    const receiver = nearest(nextSide, outlet, holder, true);
    const aim = corner ? outlet : receiver ? at(receiver) : outlet;
    if (catching) {
      const arc = volley ? 3 : 0.45;
      emit(volley ? "long_ball" : "pass", side, volley ? "Kaleci voleyle oyunu başlattı." : "Kaleci topu elle oyuna soktu.",
        2, keeper, receiver, aim, arc, true,
        { from: position, to: aim, height: arc + 1.2, shot: { startZ: 1.2, arc } });
      holder = receiver;
    } else if (corner) {
      cornerKick(nextSide, end, aim, receiver, collector);
    } else {
      emit("interception", nextSide, "Seken topu aldı.", 0.45, collector, undefined, end, 0, true,
        { from: end, to: end, height: 0 });
    }
  }

  function attack(side: Side, scorer: ScriptPlayer | undefined, event: MatchEvent, restart?: MatchEvent) {
    const goal = event.type === "goal";
    const setPiece = event.type === "penalty_missed" ? "penalty" : event.setPiece;
    const zone = zoneOf(event);
    const aim = zone ? zonePoint(side, zone) : pitch(side, 89, 28 + rng() * 12);
    if (!setPiece) gain(side);
    const nearby = { x: (position.x * 3 + aim.x) / 4, y: (position.y * 3 + aim.y) / 4 };
    const kind = setPiece === "penalty" ? "penalty" : setPiece === "corner" ? "header" : "shot";
    const takerId = restart?.playerId;
    const setPieceTaker = active[side].find(({ id }) => id === takerId);
    let finisher = scorer ?? (setPiece !== "corner" ? setPieceTaker : undefined)
      ?? nearest(side, setPiece ? aim : nearby, setPieceTaker, true) ?? holder;
    const anchor = goal && !scorer ? aim : finisher === holder && zone ? position : finisher ? shape(finisher, aim, side) : aim;
    const strike = shotOrigin(side, kind, zone, aim, anchor);
    if (!scorer && !setPiece && zone && finisher === holder && metresBetween(strike, position) > 10) {
      // Uzun süre top sürmek yerine, vuruş noktasına yakın oyuncuyu pasla bul.
      finisher = nearest(side, strike, holder, true) ?? finisher;
    }
    const restartZone = zoneOf(restart) ?? zone;
    const previous = position;
    let setup: Record<string, PitchPoint> | undefined;
    if (setPiece === "corner") {
      const near = restartZone ? zonePoint(side, restartZone) : position;
      const receiver = finisher === setPieceTaker ? undefined : finisher;
      cornerKick(side, near, strike, receiver, setPieceTaker);
    } else if (setPiece === "free_kick" || setPiece === "penalty") {
      // Motor faul için metre koordinatı yerine bölge gönderir.
      position = setPiece === "penalty" ? strike : restartZone ? zonePoint(side, restartZone) : strike;
      setup = setPieceFormation([...active.home, ...active.away], setPiece, side, position, finisher);
    } else {
      if (zone && goal && !scorer && kind === "shot") {
        const approach = { x: strike.x + (side === "home" ? -3 : 3), y: strike.y };
        if (finisher === holder) carry(side, approach);
        else pass(side, finisher, approach);
        carry(side, strike);
      } else if (finisher !== holder) {
        pass(side, finisher, strike);
      } else if (!zone && !setPiece) {
        carry(side, withinPitch({ x: position.x + (side === "home" ? 2.4 : -2.4), y: position.y }));
      } else if (metresBetween(position, strike) > 0) {
        const support = goal && metresBetween(position, strike) > 24
          ? nearest(side, strike, finisher, true) : undefined;
        if (support) {
          // Uzaktan gelen atakta golcü pasla buluşur.
          pass(side, support, at(support));
          pass(side, finisher, strike);
        } else {
          carry(side, strike);
        }
      }
    }
    const keeper = active[opponent(side)].find((player) => player.role === "GK");
    const saved = !goal && event.type !== "penalty_missed" && keeper !== undefined && rng() < 0.5;
    const power = saved ? saveRng() : 0.5;
    const path = saved ? {
      from: position, to: keeperContact(side, position, at(keeper), saveRng),
      height: kind === "header" ? 2.1 : 1.2,
      shot: { startZ: kind === "header" ? 2.1 : 0, arc: 0.1 },
    } : shotPath(side, kind, position, goal ? "goal" : "miss", shotRng);
    emit(kind, side, kind === "penalty" ? "Penaltı vuruşu!" : kind === "header" ? "Kafa vuruşu!"
      : setPiece === "free_kick" ? "Serbest vuruş kullanıldı." : "Şutunu çekti!",
      0.5, finisher, saved ? keeper : undefined, path.to, path.height, true, path, saved ? 25 + power * 6 : 28, setup, previous);
    holder = undefined;
    if (goal) {
      emit("goal", side, "Gol! Top ağlarda.", 0.7, scorer);
      restartSide = opponent(side);
      // Gol anonsunun ardından top toplayıcı orta noktaya yeni top gönderir.
      emit("dribble", restartSide, "", 2.3, undefined, undefined, CENTER, 2.2, false);
      drafts.at(-1)!.restart = "goal";
      emit("celebration", side, "Gol sevinci başladı.", 2, scorer);
      kickoff(opponent(side));
    } else if (saved) {
      keeperSave(keeper, power);
    } else {
      emit(event.type === "penalty_missed" ? "penalty_missed" : "miss", side,
        event.type === "penalty_missed" ? "Penaltı gol olmadı." : "Top auta çıktı.", 0.15, scorer, keeper);
      restartAfterMiss(opponent(side), path.shot?.stop ?? position);
    }
  }

  /** Sıradaki önemli an yakınsa, sakin oyunun topu götürmesi gereken yer ve kalan sakin dakika sayısı. */
  function upcomingMoment(minute: number, from: number) {
    const event = events.slice(from).find(({ type }) => steeringEvents.has(type));
    if (!event || event.minute - minute > QUIET_STEER_MINUTES || (minute <= 45 && event.minute > 45)) return;
    const side: Side = event.teamId === result.homeTeamId ? "home" : "away";
    const zone = zoneOf(event);
    const spot = zone ? zonePoint(side, zone) : undefined;
    const local = spot ? pitch(side, spot.x, spot.y) : undefined;
    let point: PitchPoint;
    if (event.type === "corner") point = pitch(side, 86, (local?.y ?? 34) < 34 ? 9 : 59);
    else if (event.type === "free_kick") point = spot ?? pitch(side, 78, 34);
    else if (event.type === "penalty") point = pitch(side, 84, 34);
    // Atak öncesi son pas buradan verilir: hedef bölgenin 14 m gerisi, aynı koridor.
    else point = pitch(side, Math.max(30, (local?.x ?? 89) - 14), local?.y ?? 34);
    let left = 0;
    for (let m = minute; m < event.minute; m++) if (!eventMinutes.has(m) && m !== 45) left++;
    // Atağı bitirecek oyuncu topu sakin pasla almaz; atak her zamanki gibi ona pasla başlar.
    const finisher = event.type === "goal" || event.type === "chance" || event.type === "penalty_missed" ? event.playerId : undefined;
    return { side, point, left: Math.max(1, left), finisher };
  }

  /** Topa en yakın oyuncunun takımı. */
  function closerSide(): Side {
    const home = nearest("home", position);
    const away = nearest("away", position);
    if (!home || !away) return home ? "home" : "away";
    return metresBetween(at(home), position) <= metresBetween(at(away), position) ? "home" : "away";
  }

  /**
   * Sakin dakika: takım topu kurar, kanada açar, ileri taşır, kaybeder; önemli an yakınsa topu oraya götürür.
   * settle: devre arası düdüğünden önce top orta sahaya geri oynanır.
   */
  function quietPlay(minute: number, from: number, settle = false) {
    const event = settle ? undefined : upcomingMoment(minute, from);
    const side = holder?.side ?? event?.side ?? (settle ? closerSide() : quietRng() < 0.5 ? "home" : "away");
    // Devre arası ve maç sonu düdüğünden hemen önce top el değiştirmez; devre öncesi top ortaya döner.
    const closing = settle || (minute < 45 && 45 - minute <= 2) || lastMinute - minute <= 2;
    const moment = event ?? (minute <= 45 && closing
      ? { side, point: pitch(side, settle ? 42 : 45, 34), left: settle ? 1 : 45 - minute } : undefined);
    const fresh = !holder;
    holder ??= nearest(side, position);
    const kicker = holder;
    const local = (point: PitchPoint) => pitch(side, point.x, point.y);
    const depth = local(position).x;
    const tendency = tendencies[side] ?? {};
    const steering = moment?.side === side ? moment : undefined;
    // Önemli anı rakip oynayacaksa top kaybedilir; yoksa ileri bölgede daha sık kaybedilir.
    const turnover = moment ? moment.side !== side && (moment.left <= 1 || quietRng() < 0.6)
      : !closing && quietRng() < 0.1 + (depth > 70 ? 0.25 : depth > 52 ? 0.08 : 0);

    // Topa uzak kalan oyuncu önce topa gelir.
    if (!kicker || fresh || metresBetween(at(kicker), position) > 3) {
      carry(side, position, false);
      return;
    }
    // Taç atışı önemli ana hazırlıkta ya da düdükten hemen önce araya girmez.
    if (!moment && !closing && minute > 45 && quietUntilThrow > 0 && active[opponent(side)].some(({ role }) => role !== "GK")
      && --quietUntilThrow === 0) {
      const touchline = throwRng() < 0.5 ? 0 : 68;
      const inward = touchline === 0 ? 1 : -1;
      const spot = { x: Math.max(4, Math.min(101, position.x)), y: touchline };
      const out = { ...spot, y: touchline - inward * 0.3 };
      const throwingSide = opponent(side);
      const taker = nearest(throwingSide, spot, undefined, true);
      const aim = { x: spot.x + (spot.x < CENTER.x ? 5 : -5), y: touchline + inward * 8 };
      const receiver = nearest(throwingSide, aim, taker, true);
      emit("long_ball", side, "Top taç çizgisini geçti.", 2, holder, undefined, out, 1);
      holder = undefined;
      position = spot;
      const setup = setPieceFormation([...active.home, ...active.away], "free_kick", throwingSide, spot, taker, receiver, aim);
      emit("pass", throwingSide, "Taç atışı kullanıldı.", 2, taker, receiver, aim, 1.6, true,
        undefined, undefined, setup, out);
      holder = receiver;
      return;
    }

    // Hedefe zaman varsa top önce hedefin tarafındaki kanattan ilerler, son pasta içeri girer.
    const route = steering && steering.left >= 2 && !settle
      ? { x: steering.point.x, y: steering.point.y < 34 ? 7 : 61 } : steering?.point;
    const carryChance = kicker.role === "GK" || turnover || settle ? 0 : steering ? 0.15 : wingY(position.y) ? 0.55 : 0.2;
    // Kanadın hemen içindeki oyuncu (iç koridor) topu çapraz, çizgiye doğru sürer.
    const innerChannel = !wingY(position.y) && Math.abs(position.y - 34) > 10;
    // Sakin top sürme: 2 sn'de en çok 4 m, oyuncu topun önünde kalır.
    const quietCarry = (goal: PitchPoint) => {
      const direction = Math.atan2(goal.y - position.y, goal.x - position.x) + (quietRng() - 0.5) * 0.5;
      const step = Math.min(4, Math.max(1, metresBetween(position, goal)));
      emit("dribble", side, "", QUIET_MS / 1000, kicker, undefined,
        withinPitch({ x: position.x + step * Math.cos(direction), y: position.y + step * Math.sin(direction) }), 0, false);
    };
    if (quietRng() < (innerChannel && !steering ? Math.max(carryChance, 0.45) : carryChance)) {
      quietCarry(route ?? pitch(side, Math.min(100, depth + 10),
        wingY(position.y) ? local(position).y : innerChannel ? (local(position).y < 34 ? 4 : 64) : 34));
      return;
    }

    const team = turnover ? opponent(side) : side;
    const aim = route ?? (turnover && moment ? moment.point : undefined);
    const focus = steering ? (steering.left <= 1 ? 5 : 8 + 6 * steering.left) : 5;
    const candidates = active[team].flatMap((player) => {
      if (player === kicker || (event && player.id === event.finisher)) return [];
      if (player.role === "GK" && (turnover || depth > 40)) return [];
      const spot = at(player);
      // Alıcı en çok 1.2 m adım atar: pası kesen topa, diğerleri hücum yönüne ya da hedefe doğru;
      // kanadın içindeki oyuncu çizgiye açılır.
      const wide = Math.abs(spot.y - 34) > 10;
      const toward = turnover ? position : aim ?? pitch(side, local(spot).x + (wide ? 1 : 50),
        wide ? (local(spot).y < 34 ? 0 : 68) : local(spot).y);
      const gap = metresBetween(spot, toward);
      const step = gap > 0 ? Math.min(1.2, gap) / gap : 0;
      const to = withinPitch({ x: spot.x + (toward.x - spot.x) * step, y: spot.y + (toward.y - spot.y) * step });
      const length = metresBetween(position, to);
      if (length < QUIET_PASS.min || length > QUIET_PASS.max) return [];
      // Alıcı topa sakin dakikanın içinde yetişebilmeli.
      if (approachMs(metresBetween(spot, to) + 1) + 300 > QUIET_MS) return [];
      const forward = local(to).x - depth;
      let weight = forward > 6 ? 1.2 : forward < -4 ? 0.55 : 0.9;
      if (Math.abs(to.y - position.y) > 22) weight *= 1.4;
      if (wingY(to.y)) weight *= 4;
      // Gerçek maçta pasların çoğu 20 m altıdır; uzun top daha seyrek.
      weight *= length < 15 ? 1.8 : length < 22 ? 1.3 : 0.6;
      if (player === previousHolder) weight *= 0.3;
      // Devre öncesi geri oynamada top santra yerine yakın oyuncuya gider; öndekiler geri koşabilir.
      if (settle) weight *= Math.exp(-metresBetween(to, formationPosition(player, player.home, CENTER)) / 4);
      if (tendency.passing === "short") weight *= length < 16 ? 1.6 : length > 26 ? 0.5 : 1;
      if (tendency.passing === "long") weight *= length > 24 ? 2 : length < 12 ? 0.6 : 1;
      if (tendency.style === "attacking" && forward > 6) weight *= 1.3;
      if (tendency.style === "defensive") weight *= forward < -4 ? 1.3 : forward > 6 ? 0.85 : 1;
      if (aim) {
        // Hedefe yaklaştıran pas öne çıkar, uzaklaştıran seyrekleşir.
        const gain = metresBetween(position, aim) - metresBetween(to, aim);
        weight *= Math.exp(-metresBetween(to, aim) / focus) * (gain > 0 ? 1 + gain / 10 : 0.35);
      }
      return [{ player, to, length, weight }];
    });
    const total = candidates.reduce((sum, { weight }) => sum + weight, 0);
    let pick = quietRng() * total;
    const choice = candidates.find(({ weight }) => (pick -= weight) <= 0) ?? candidates.at(-1);
    if (!choice || !(total > 0)) {
      carry(side, kicker.role === "GK" ? position : withinPitch({ x: position.x + (side === "home" ? 2 : -2), y: position.y }), false);
      return;
    }

    const { player: receiver, to, length } = choice;
    // Süreler tam milisaniye: vuruş anı diğer eylemlerle aynı yuvarlamayı kullanır.
    const travel = Math.floor(length / quietPassSpeed(length) * 1000);
    // Kalan süre vuruş hazırlığına gider; sakin dakika 2 sn sürer.
    const windup = Math.max(QUIET_WINDUP_MS, QUIET_MS - travel);
    const long = length > 24;
    emit(long ? "long_ball" : "pass", side, "", (windup + travel) / 1000, kicker, receiver, to,
      long ? 2 + length * 0.05 : 0, false);
    drafts.at(-1)!.windupMs = windup;
    previousHolder = kicker;
    holder = receiver;
  }

  let eventIndex = 0;
  let restart: MatchEvent | undefined;
  kickoff("home");
  for (let minute = 1; minute <= lastMinute; minute++) {
    while (events[eventIndex]?.minute === minute) {
      const event = events[eventIndex++]!;
      const side = event.teamId === result.homeTeamId ? "home" : "away";
      if (secondHalfPending && event.type !== "substitution") kickoff("away");
      const actor = active[side].find((player) => player.id === event.playerId);
      switch (event.type) {
        case "goal":
        case "chance":
        case "penalty_missed":
          attack(side, actor, event, restart);
          restart = undefined;
          break;
        case "corner":
        case "free_kick":
        case "penalty": {
          const next = events[eventIndex];
          if (next?.minute === minute && next.teamId === event.teamId
            && (next.setPiece === event.type || (event.type === "penalty" && next.type === "penalty_missed"))) {
            restart = event;
            break;
          }
          const zone = zoneOf(event);
          const spot = zone ? zonePoint(side, zone) : position;
          const taker = actor ?? nearest(side, spot, undefined, true);
          const aim = pitch(side, 94, 34);
          const receiver = nearest(side, aim, taker, true);
          if (event.type === "penalty") {
            attack(side, taker, { ...event, type: "penalty_missed" }, event);
          } else if (event.type === "corner") {
            cornerKick(side, spot, aim, receiver, taker);
          } else {
            const previous = position;
            position = spot;
            const setup = setPieceFormation([...active.home, ...active.away], "free_kick", side, spot, taker);
            pass(side, receiver, aim, "free_kick", taker, setup, undefined, previous);
          }
          break;
        }
        case "yellow":
        case "red": {
          const victimSide = opponent(side);
          const zone = actor ? at(actor) : position;
          const spot = { x: Math.max(1, Math.min(104, zone.x)), y: Math.max(1, Math.min(67, zone.y)) };
          const victim = nearest(victimSide, spot, undefined, true) ?? nearest(victimSide, spot);
          if (actor && victim) {
            gain(victimSide);
            const gap = metresBetween(position, spot);
            // Duran oyuncu topu uzun süremez, top ondan kaçar. Top 12 m'den uzaktaysa faul topun
            // 12 m ilerisinde olur; faulü yapacak oyuncu oraya koşar.
            // Kaleci kalesinden çıkmaz; kaleci faulünde top kalecinin yanına kadar sürülür.
            if (holder === victim) carry(victimSide, gap > 12 && actor.role !== "GK" ? {
              x: position.x + (spot.x - position.x) * 12 / gap, y: position.y + (spot.y - position.y) * 12 / gap,
            } : spot);
            else pass(victimSide, victim, spot);
            const approach = approachMs(metresBetween(at(actor), position) + 8) / 1000;
            emit("foul", side, "Hakem faulü verdi.", Math.max(4, Math.ceil(2000 * approach) / 1000), actor, victim);
          }

          // İkinci sarı ve kırmızı aynı faulün ardından gelir.
          const next = events[eventIndex];
          const secondYellow = event.type === "yellow" && next?.type === "red"
            && next.minute === minute && next.playerId === event.playerId && next.teamId === event.teamId;
          const showCard = (type: "yellow" | "red") => emit(type === "yellow" ? "yellow_card" : "red_card", side,
            type === "yellow" ? "Hakem sarı kart gösterdi." : "Hakem kırmızı kart gösterdi.", 3, actor, victim);
          showCard(event.type);
          if (secondYellow) {
            showCard("red");
            eventIndex++;
          }
          if (actor && (event.type === "red" || secondYellow)) {
            const cardStart = elapsed + drafts.slice(0, -1).reduce((sum, draft) => sum + draft.duration, 0);
            redExitDeadline = cardStart + 15_000 * speed;
            active[side] = active[side].filter((player) => player !== actor);
            if (holder === actor) holder = undefined;
          }
          if (actor && victim) {
            const aim = pitch(victimSide, 94, 34);
            const receiver = nearest(victimSide, aim, victim, true);
            const landing = receiver ? shape(receiver, position, victimSide) : aim;
            const setup = setPieceFormation([...active.home, ...active.away], "free_kick", victimSide, position, victim);
            const shortPass = { x: position.x, y: position.y + (position.y < CENTER.y ? 5 : -5) };
            pass(victimSide, receiver, metresBetween(position, landing) >= 1 ? landing : shortPass,
              "free_kick", victim, setup);
          }
          break;
        }
        case "substitution": {
          const outgoing = event.playerId ? roster.get(event.playerId) : undefined;
          const id = event.replacementId;
          const saved = id ? result.substitutes?.[id] : undefined;
          const listed = id ? roster.get(id) : undefined;
          const incoming: ScriptPlayer | undefined = id ? {
            ...listed, ...outgoing,
            id, side, name: listed?.name ?? saved?.name ?? "Yedek oyuncu",
            number: listed?.number ?? saved?.number ?? 0,
            role: outgoing?.role ?? listed?.role ?? "MF",
            home: outgoing?.home ?? listed?.home ?? pitch(side, 52.5, 34),
          } : undefined;
          if (incoming) {
            roster.set(incoming.id, incoming);
            expected.set(incoming.id, { x: incoming.home.x, y: 0 });
          }
          emit("substitution", side, "Oyuncu değişikliği yapıldı.", secondHalfPending ? tunnelStepSeconds : 12, outgoing, incoming);
          if (secondHalfPending) drafts.at(-1)!.restart = "half_time_exit";
          active[side] = active[side].filter((player) => player !== outgoing);
          if (incoming) active[side].push(incoming);
          if (holder === outgoing) holder = undefined;
          break;
        }
        case "injury":
          emit("injury", side, "Oyuncu sakatlık geçirdi.", 4, actor);
          if (holder === actor) holder = undefined;
          break;
      }
      if (actor && event.type === "injury") {
        active[side] = active[side].filter((player) => player !== actor);
        if (holder === actor) holder = undefined;
      }
    }

    if (secondHalfPending) kickoff("away");
    if (minute === 45) {
      // Devre arası 8 sn sürer. İlk yarı rakip kale önünde bittiyse top önce orta sahaya geri oynanır,
      // böylece oyuncular santra dizilişine yetişir (8 sn'de ~36 m yürünebilir).
      const kickoffGap = () => Math.max(...[...active.home, ...active.away]
        .map((player) => metresBetween(at(player), formationPosition(player, player.home, CENTER))));
      for (let step = 0; step < 3 && (metresBetween(position, CENTER) > 25 || kickoffGap() > 36); step++) {
        quietPlay(minute, eventIndex, true);
      }
      secondHalfPending = true;
      restartSide = "away";
      let next = eventIndex;
      while (events[next]?.minute === 46 && events[next]?.type === "substitution") next++;
      tunnelStepSeconds = 4 / (next - eventIndex + 1);
      emit("half_time", null, "İlk yarı sona erdi.", tunnelStepSeconds, undefined, undefined, CENTER);
      drafts.at(-1)!.restart = "half_time_exit";
    }
    if (minute === lastMinute) {
      const finalWhistle = elapsed + drafts.reduce((sum, draft) => sum + draft.duration, 0);
      emit("full_time", null, "Maç sona erdi.", Math.max(4, (redExitDeadline - finalWhistle) / 1000));
    }
    if (!drafts.length) quietPlay(minute, eventIndex);

    for (const draft of drafts) {
      const t = elapsed / speed;
      elapsed += draft.duration;
      actions.push({
        ...draft, id: `a${actions.length + 1}`, minute, t, duration: draft.duration / speed,
        ...(draft.windupMs !== undefined && { windupMs: draft.windupMs / speed }),
      });
    }
    drafts.length = 0;
  }

  // Not: Sakin dakikalar hep ~2 sn kalır (kullanıcı kararı, #267). Santraya dönüş süresi
  // sakin oyundan kısılarak telafi edilmez; maç toplamda biraz uzayabilir.

  const durationMs = elapsed / speed;
  if (!Number.isFinite(durationMs) || durationMs <= 0) throw new RangeError("Oynatma süresi geçersiz.");
  return { matchId, home: teams.home, away: teams.away, players: [...roster.values()], actions, durationMs, speed };
}
