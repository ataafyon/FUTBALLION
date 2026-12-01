import { approachMs, formationPosition, inPenaltyArea, metresBetween, PITCH_CENTER as CENTER, withinPitch } from "../formation";
import { createRng } from "@futballion/engine";
import { PITCH_BANDS, PITCH_LANES, type MatchEvent, type MatchResult, type Zone } from "@futballion/shared";
import type { ActionKind, BallPath, MatchScript, PitchPoint, ScriptAction, ScriptPlayer, Side, TeamInfo } from "../types";

type Draft = Omit<ScriptAction, "id" | "t" | "minute">;
type Teams = Record<Side, TeamInfo>;
type BuildOptions = { speed?: number; matchId?: string };

const opponent = (side: Side): Side => side === "home" ? "away" : "home";
const pitch = (side: Side, x: number, y: number): PitchPoint =>
  side === "home" ? { x, y } : { x: 105 - x, y: 68 - y };
const zoneOf = (event?: MatchEvent) => {
  const zone = (event as (MatchEvent & { zone?: Zone }) | undefined)?.zone;
  if (zone && Number.isInteger(zone.band) && zone.band >= 0 && zone.band < PITCH_BANDS
    && Number.isInteger(zone.lane) && zone.lane >= 0 && zone.lane < PITCH_LANES) return zone;
};
const zonePoint = (side: Side, zone: Zone) =>
  pitch(side, (zone.band + 0.5) * 105 / PITCH_BANDS, (zone.lane + 0.5) * 68 / PITCH_LANES);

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
  const to = outcome === "miss" ? pitch(side, 101, 34) : pitch(side, 107, y);
  const netImpact = outcome === "goal" ? { ...to, z: z * 0.85, progress: impactProgress } : undefined;
  // Ortak konum doğrulayıcısı çizginin en çok 2 m dışına izin verir.
  const slope = (y - pitch(side, from.x, from.y).y) / distanceToLine;
  const room = Math.sqrt(Math.max(0, 8 ** 2 - depth ** 2));
  const lateralTravel = Math.max(-room, Math.min(room, depth * (grazedPost ? Math.sign(y - 34) * 0.65 : slope)));
  const stop = outcome === "miss" ? pitch(side, 105 + depth, y + lateralTravel) : undefined;
  const firstLength = metresBetween(from, line);
  const crossing = { ...line, z, progress: impactProgress * firstLength / (firstLength + metresBetween(line, stop ?? to)) };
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
  { speed = 1, matchId = `${result.homeTeamId}:${result.awayTeamId}:${seed}` }: BuildOptions = {},
): MatchScript {
  if (!Number.isFinite(speed) || speed <= 0 || !Number.isFinite(2000 / speed)) {
    throw new RangeError("Oynatma hızı pozitif ve sonlu olmalı.");
  }

  const rng = createRng(seed);
  const shotRng = createRng(seed ^ 0x272);
  const saveRng = createRng(seed ^ 0x273);
  const events = [...result.events].sort((a, b) => a.minute - b.minute);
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
  let restartSide: Side | undefined;
  let secondHalfPending = false;
  let tunnelStepSeconds = 4;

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
    const parriedCorner = kind === "corner" && previous?.kind === "save";
    const approachMargin = parriedCorner ? 3 : shot ? (actor === holder ? 1.75 : 3.5) : 1;
    const actorRun = actor && (actor !== holder || shot || parriedCorner)
      ? approachMs(actorDistance + approachMargin) - lead : 0;
    const receiverRun = target && to ? approachMs(metresBetween(at(target), to) + 1) : 0;
    const saveRun = shot && target && to
      ? Math.max(approachMs(metresBetween(at(target), to) + 1),
        1000 * (metresBetween(at(target), to) / 4 + 0.8)) - travel : 0;
    const keeperDelivery = actor?.role === "GK" && !shot && path?.shot;
    const minimumWindup = keeperDelivery ? 120 : kind === "long_ball" ? 850 : 650;
    const receiverWindup = shot && target ? 0 : receiverRun - travel + (keeperDelivery ? 0 : 300);
    const windup = kick ? Math.ceil(highlight ? Math.max(minimumWindup, actorRun, receiverWindup, saveRun) : 350)
      : kind === "dribble" && highlight ? Math.ceil(approachMs(distance) - travel) : 0;
    // Koşu süresini vuruş hazırlığına ekle, topun hareket hızı aynı kalsın.
    const duration = takeover
      ? Math.max(seconds * 1000, Math.ceil(actorRun))
      : highlight && distance > 0 && kind !== "celebration" && kind !== "half_time" ? windup + travel : seconds * 1000;
    drafts.push({
      kind, side, commentary, duration, score, highlight,
      ...(to && (kick || windup > 0) && { windupMs: distance > 0 ? windup : 0 }),
      ...(actor && { actor: actor.id }),
      ...(target && { target: target.id }),
      ...(path ? { ball: path } : to && distance > 0 && { ball: { from: position, to, height } }),
    });
    for (const player of [...active.home, ...active.away]) {
      const start = at(player);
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
      if (player.role === "GK") end = inPenaltyArea(end, player.side, 0.05);
      const estimate = player === actor ? duration + lead : duration;
      const fraction = Math.min(1, estimate * 0.005 / Math.max(0.01, metresBetween(start, end)));
      expected.set(player.id, { x: start.x + (end.x - start.x) * fraction, y: start.y + (end.y - start.y) * fraction });
    }
    if (to) position = to;
  }

  function pass(side: Side, receiver: ScriptPlayer | undefined, to: PitchPoint, kind?: "kickoff" | "corner" | "free_kick", kicker = holder) {
    const long = metresBetween(position, to) > 24;
    const action = kind ?? (long ? "long_ball" : "pass");
    const lines = { kickoff: "Santra yapıldı.", corner: "Korner kullanıldı.", free_kick: "Serbest vuruş kullanıldı.",
      long_ball: "Topu ileriye gönderdi.", pass: "Pasını verdi." };
    emit(action, side, lines[action], 2, kicker, receiver, to, action === "corner" ? 4 : long ? 3 : 0);
    holder = receiver;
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
      ? { x: side === "home" ? 0 : 105, y: position.y < 34 ? 0.3 : 67.7 }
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
      pass(nextSide, receiver, aim, "corner");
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
    gain(side);
    const nearby = { x: (position.x * 3 + aim.x) / 4, y: (position.y * 3 + aim.y) / 4 };
    const kind = setPiece === "penalty" ? "penalty" : setPiece === "corner" ? "header" : "shot";
    const takerId = restart?.playerId;
    const setPieceTaker = active[side].find(({ id }) => id === takerId);
    let finisher = scorer ?? nearest(side, setPiece ? aim : nearby, setPieceTaker, true) ?? holder;
    const anchor = goal && !scorer ? aim : finisher === holder && zone ? position : finisher ? shape(finisher, aim, side) : aim;
    const strike = shotOrigin(side, kind, zone, aim, anchor);
    if (!scorer && !setPiece && zone && finisher === holder && metresBetween(strike, position) > 10) {
      // Uzun süre top sürmek yerine, vuruş noktasına yakın oyuncuyu pasla bul.
      finisher = nearest(side, strike, holder, true) ?? finisher;
    }
    if (setPiece === "corner" || setPiece === "free_kick") {
      const origin = zoneOf(restart);
      const aim = origin ? zonePoint(side, origin) : setPiece === "corner" ? pitch(side, 104, 1) : strike;
      const taker = setPieceTaker ?? nearest(side, aim, finisher) ?? finisher;
      const point = origin && goal && !scorer ? aim : taker ? shape(taker, aim, side) : aim;
      if (taker !== holder) pass(side, taker, point);
      else if (metresBetween(position, point) > 1) carry(side, point);
      const relay = taker && taker === finisher ? nearest(side, strike, taker) : undefined;
      pass(side, relay ?? finisher, relay ? shape(relay, strike, side) : strike, setPiece, taker);
      if (relay) pass(side, finisher, strike);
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
    emit(kind, side, kind === "penalty" ? "Penaltı vuruşu!" : kind === "header" ? "Kafa vuruşu!" : "Şutunu çekti!",
      0.5, finisher, saved ? keeper : undefined, path.to, path.height, true, path, saved ? 25 + power * 6 : 28);
    holder = undefined;
    if (goal) {
      emit("goal", side, "Gol! Top ağlarda.", 1.2, scorer);
      restartSide = opponent(side);
      emit("celebration", side, "Gol sevinci başladı.", 2, scorer, undefined, CENTER);
      kickoff(opponent(side));
    } else if (saved) {
      keeperSave(keeper, power);
    } else {
      emit(event.type === "penalty_missed" ? "penalty_missed" : "miss", side,
        event.type === "penalty_missed" ? "Penaltı gol olmadı." : "Top auta çıktı.", 1.2, scorer, keeper);
      const receivingSide = opponent(side);
      const kicker = keeper ?? nearest(receivingSide, position);
      const aim = pitch(receivingSide, 35, 34);
      const receiver = nearest(receivingSide, aim, kicker);
      const outlet = receiver ? shape(receiver, position, receivingSide) : aim;
      // Pası oyuncunun önüne bırak, dizilişteki noktaya kadar koşmasını bekleme.
      const ready = receiver ? at(receiver) : outlet;
      const lead = { x: (outlet.x + ready.x) / 2, y: (outlet.y + ready.y) / 2 };
      pass(receivingSide, receiver, lead, "free_kick", kicker);
    }
  }

  function quietPlay() {
    const side = holder?.side ?? (rng() < 0.5 ? "home" : "away");
    holder ??= nearest(side, position);
    if (holder?.role === "GK") {
      const outlet = pitch(side, 20, 34);
      const receiver = nearest(side, outlet, holder, true);
      emit("pass", side, "", 2, holder, receiver, receiver ? at(receiver) : outlet, 0, false);
      holder = receiver;
      return;
    }
    const base = holder ? shape(holder, CENTER, side) : CENTER;
    const anchor = { x: (CENTER.x + base.x) / 2, y: (CENTER.y + base.y) / 2 };
    const angle = Math.atan2(anchor.y - position.y, anchor.x - position.x) + (rng() - 0.5) * 1.6;
    carry(side, withinPitch({ x: position.x + 3 * Math.cos(angle), y: position.y + 3 * Math.sin(angle) }), false);
  }

  const lastMinute = Math.max(90, events.at(-1)?.minute ?? 90);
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
          gain(side);
          const taker = actor ?? holder;
          if (taker && taker !== holder) pass(side, taker, shape(taker, position, side));
          const aim = pitch(side, 84, 34);
          const receiver = nearest(side, aim, taker);
          if (event.type === "penalty") {
            attack(side, taker, { ...event, type: "penalty_missed" }, event);
          } else {
            pass(side, receiver, receiver ? shape(receiver, aim, side) : aim, event.type, taker);
          }
          break;
        }
        case "yellow":
        case "red": {
          const previous = drafts.at(-1);
          if (!(event.type === "red" && previous?.kind === "yellow_card" && previous.actor === actor?.id && previous.side === side)) {
            const victimSide = opponent(side);
            gain(victimSide);
            const victim = holder;
            emit("foul", side, "Hakem faulü verdi.", 2, actor, victim);
          }
          emit(event.type === "yellow" ? "yellow_card" : "red_card", side,
            event.type === "yellow" ? "Hakem sarı kart gösterdi." : "Hakem kırmızı kart gösterdi.", 3, actor);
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
      if (actor && (event.type === "injury" || event.type === "red")) {
        active[side] = active[side].filter((player) => player !== actor);
        if (holder === actor) holder = undefined;
      }
    }

    if (secondHalfPending) kickoff("away");
    if (minute === 45) {
      secondHalfPending = true;
      restartSide = "away";
      let next = eventIndex;
      while (events[next]?.minute === 46 && events[next]?.type === "substitution") next++;
      tunnelStepSeconds = 4 / (next - eventIndex + 1);
      emit("half_time", null, "İlk yarı sona erdi.", tunnelStepSeconds, undefined, undefined, CENTER);
      drafts.at(-1)!.restart = "half_time_exit";
    }
    if (minute === lastMinute) emit("full_time", null, "Maç sona erdi.", 4);
    if (!drafts.length) quietPlay();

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
