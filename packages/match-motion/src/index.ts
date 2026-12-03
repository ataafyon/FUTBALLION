import { approachMs, ballProgress, createRng, formationPosition, inPenaltyArea, metresBetween, PITCH_CENTER as CENTER, PLAYER_ACCELERATION as ACCELERATION, PLAYER_MAX_SPEED as MAX_SPEED, type MatchScript, type PitchPoint, type ScriptAction, type ScriptPlayer, type Side } from "@futballion/match-script";

export interface PlayerPosition extends PitchPoint {
  /** +x ekseninden +y yönüne, radyan. */
  facing: number;
  /** Metre/saniye. */
  speed: number;
  distance: number;
  strideOffset: number;
  goalkeeper: boolean;
  threatened: boolean;
  lateralSpeed: number;
  /** Geri adımın hızı, metre/saniye. */
  backwardSpeed: number;
  /** Hareket hedefinin yönü, radyan. Hedefe ulaşıldığında null. */
  targetFacing: number | null;
  diveSide: number;
  reaction?: "knee_slide" | "arms_raised" | "team_celebration" | "disappointed" | "handshake";
}

export interface MatchPositions {
  players: Record<string, PlayerPosition>;
  ball: PitchPoint & { z: number };
  possessionSide?: Side;
  possessionOwner?: string;
}

interface Frame {
  time: number;
  points: PitchPoint[];
  speeds: number[];
  facings: number[];
  targetFacings: (number | null)[];
  retreating: boolean[];
  distances: number[];
  curves: Curve[];
  stopTimes: number[];
  referee: PitchPoint;
  off: readonly boolean[];
  reactions?: ReadonlyMap<number, PlayerPosition["reaction"]>;
}

interface Possession {
  owner?: string;
  chaser?: string;
  point: PitchPoint;
}

const TURN_RATE = 3 * Math.PI;
const STEP_MS = 100;
const STEERING_RATE = 1.5 * Math.PI;
const RETREAT_ANGLE = 100 * Math.PI / 180;
const angleBetween = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const CLEARANCE = 0.91;
const TUNNEL = { x: CENTER.x, y: 0 };
const isGoalReturn = (action?: ScriptAction) => action?.restart === "goal" && !!action.ball;
const KEEPER_INSET = 0.05;
const STEERING_ANGLES = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2];
const receivingKinds = new Set(["kickoff", "pass", "long_ball", "corner", "free_kick"]);
const takingKinds = new Set(["save", "tackle", "interception", "dribble"]);
const isDuel = (action?: ScriptAction) => action?.kind === "tackle" || action?.kind === "interception";
const CONTROL_DISTANCE = 1.5;
const DUEL_DISTANCE = 1;
const strikingKinds = new Set(["shot", "header", "penalty"]);
const cardKinds = new Set<ScriptAction["kind"]>(["yellow_card", "red_card"]);
export const isStrike = (kind: ScriptAction["kind"]) => receivingKinds.has(kind) || strikingKinds.has(kind);

export function isHeldSave(action?: ScriptAction) {
  return action?.kind === "save" && action.ball?.shot !== undefined
    && metresBetween(action.ball.from, action.ball.to) < 0.001;
}

function saveContact(action?: ScriptAction) {
  return action?.kind === "save" ? action.ball?.shot?.startZ : undefined;
}

function shotAtGoal(side: ScriptPlayer["side"], action?: ScriptAction) {
  if (!action?.ball || action.side === side || !strikingKinds.has(action.kind)) return;
  const goalX = side === "home" ? 0 : 105;
  if (Math.abs(action.ball.to.x - goalX) <= 5 && Math.abs(action.ball.to.y - CENTER.y) <= 11) return action.ball;
}

const looseKinds = new Set(["goal", "miss", "penalty_missed", "half_time", "full_time", "offside"]);
const prepared = new WeakMap<MatchScript, ReturnType<typeof compile>>();

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

function between(a: PitchPoint, b: PitchPoint, p: number): PitchPoint {
  return { x: mix(a.x, b.x, p), y: mix(a.y, b.y, p) };
}


interface Curve {
  a: number;
  b: number;
  length: number;
}

// Catmull-Rom tegetlerinin yanal bilesenleri. Boyuna ilerlemeyi hiz profili belirler.
function curveFor(previous: PitchPoint, start: PitchPoint, end: PitchPoint, next: PitchPoint): Curve {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (!length) return { a: 0, b: 0, length };
  const limit = Math.min(0.08 * length, 0.045);
  const tangent = (a: PitchPoint, b: PitchPoint) =>
    clamp((dx * (b.y - a.y) - dy * (b.x - a.x)) / (2 * length), -limit, limit);
  return { a: tangent(previous, end), b: tangent(start, next), length };
}

function arcLength({ a, b, length }: Curve, p: number) {
  if (!a && !b) return length * p;
  const rate = (t: number) =>
    Math.hypot(length, (1 - t) * (1 - 3 * t) * a + t * (3 * t - 2) * b);
  return p * (rate(0) + 4 * rate(p / 2) + rate(p)) / 6;
}

function curvedPoint(start: PitchPoint, end: PitchPoint, { a, b, length }: Curve, p: number) {
  const center = between(start, end, p);
  if (!length) return center;
  const offset = p * (1 - p) * ((1 - p) * a - p * b) / length;
  return { x: center.x - (end.y - start.y) * offset, y: center.y + (end.x - start.x) * offset };
}

function nextSpeed(speed: number, length: number, dt: number, limit: number, acceleration: number) {
  const change = acceleration * dt;
  const braking = Math.sqrt(Math.max(0, change ** 2 / 4 + acceleration * (2 * length - speed * dt))) - change / 2;
  const minimum = Math.max(0, speed - change);
  return clamp(braking, minimum, Math.max(minimum, Math.min(limit, speed + change)));
}

function travelProgress(action: ScriptAction, time: number) {
  return action.kind === "dribble" && !isGoalReturn(action) ? clamp((time - action.t) / action.duration, 0, 1) : ballProgress(action, time);
}

function ballAlongAction(action: ScriptAction, previous: PitchPoint, time: number, speed: number, progress = travelProgress(action, time)) {
  const path = action.ball!;
  const elapsed = time - action.t;
  const windup = action.windupMs ?? 0;
  if (Math.abs(elapsed - windup) < 1e-8) return path.from;
  if (action.setPiecePositions && elapsed < windup) {
    // Oyun durduğunda topu önceki konumundan vuruş noktasına taşı.
    const settle = action.kind === "corner" ? 3000 / speed : 0;
    const returningFromOut = previous.x < 0 || previous.x > 105 || previous.y < 0 || previous.y > 68;
    const msPerMetre = returningFromOut ? 55 : 100;
    const duration = Math.min(metresBetween(previous, path.from) * msPerMetre / speed, Math.max(0, windup - settle));
    return between(previous, path.from, duration ? clamp(elapsed / duration, 0, 1) : 1);
  }
  const crossing = path.shot?.crossing;
  if (crossing && progress <= crossing.progress)
    return between(path.from, crossing, progress / crossing.progress);
  if (crossing) {
    const impact = path.shot?.netImpact;
    const from = impact && progress > impact.progress ? impact : crossing;
    const to = impact && progress <= impact.progress ? impact : { ...(path.shot?.stop ?? path.to), progress: 1 };
    return between(from, to, (progress - from.progress) / (to.progress - from.progress));
  }
  return between(path.from, path.to, progress);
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

function possessionAfter(action: ScriptAction, previous: Possession): Possession {
  const point = action.ball?.shot?.stop ?? action.ball?.to ?? previous.point;
  if (saveContact(action) !== undefined && !isHeldSave(action)) return { owner: action.target, point };
  if (isStrike(action.kind) && action.target)
    return { owner: action.target, point };
  if (takingKinds.has(action.kind)) return { owner: action.actor, point };
  if (action.ball || looseKinds.has(action.kind)) return { point };
  return previous;
}

function possessionDuring(action: ScriptAction | undefined, previous: Possession): Possession {
  if (action && (action.kind === "foul" || action.kind === "injury" || cardKinds.has(action.kind))) return { point: previous.point };
  if (action?.kind === "save" && !action.ball && action.actor) {
    return { owner: action.actor, point: previous.point };
  }
  return previous;
}

function parking(player: ScriptPlayer, index: number): PitchPoint {
  return { x: CENTER.x + (index % 11 - 5) * 1.5, y: player.side === "home" ? -2 - 2 * Math.floor(index / 11) : 70 + 2 * Math.floor(index / 11) };
}

function destination(
  player: ScriptPlayer, home: PitchPoint, point: PitchPoint,
  action: ScriptAction | undefined, ball: PitchPoint, time: number, support: PitchPoint,
): PitchPoint {
  if (action?.kind === "substitution" && player.id === action.target)
    return { x: CENTER.x, y: player.side === "home" ? 1 : 67 };

  if (action?.kind === "foul" && player.id === action.target) return action.windupMs === undefined ? point : ball;
  if (action && cardKinds.has(action.kind) && player.id === action.actor)
    return point;
  if (action?.kind === "yellow_card" || action?.kind === "red_card") {
    return player.id === action.target ? point : home;
  }

  if (action && player.id === action.actor) {
    if (action.kind === "dribble" && action.ball) {
      const lead = action.highlight ? 740 : 420;
      const progress = clamp((time + lead - action.t) / action.duration, 0, 1);
      return between(action.ball.from, action.ball.to, progress);
    }
    if (action.kind === "save" && action.ball) return action.ball.shot ? action.ball.from : action.ball.to;
    if (action.ball) return action.ball.from;
    if (takingKinds.has(action.kind) || receivingKinds.has(action.kind) || strikingKinds.has(action.kind)
      || action.kind === "foul") return ball;
  }
  if (action?.ball && player.id === action.target && (isStrike(action.kind) || saveContact(action) !== undefined))
    return action.ball.to;

  return support;
}

function clearPath(start: PitchPoint, end: PitchPoint, before: PitchPoint[], after: PitchPoint[], index: number) {
  // İki oyuncunun ara karelerde de birbirine en çok yaklaştığı anı kontrol et.
  for (let other = 0; other < before.length; other++) {
    if (other === index) continue;
    const a = before[other]!;
    const b = after[other] ?? a;
    const x = start.x - a.x;
    const y = start.y - a.y;
    const endX = end.x - b.x;
    const endY = end.y - b.y;
    // Bir eksende tüm adım boyunca yeterince uzak kalan oyuncuya yaklaşamayız.
    if ((x >= CLEARANCE && endX >= CLEARANCE) || (x <= -CLEARANCE && endX <= -CLEARANCE)
      || (y >= CLEARANCE && endY >= CLEARANCE) || (y <= -CLEARANCE && endY <= -CLEARANCE)) continue;
    const dx = endX - x;
    const dy = endY - y;
    const length = dx * dx + dy * dy;
    const t = length > 0 ? clamp(-(x * dx + y * dy) / length, 0, 1) : 0;
    if ((x + t * dx) ** 2 + (y + t * dy) ** 2 < CLEARANCE ** 2 - 1e-9) return false;
  }
  return true;
}

function walk(start: PitchPoint, goal: PitchPoint, distance: number, before: PitchPoint[], after: PitchPoint[], index: number, facing: number, keeperSide?: Side, keeperInset = KEEPER_INSET) {
  const dx = goal.x - start.x;
  const dy = goal.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length < 1e-9) return start;
  const step = Math.min(distance, length);
  for (const turn of STEERING_ANGLES) {
    const candidate = {
      x: clamp(start.x + step * Math.cos(facing + turn), Math.min(0, start.x, goal.x), Math.max(105, start.x, goal.x)),
      y: clamp(start.y + step * Math.sin(facing + turn), Math.min(0, start.y, goal.y), Math.max(68, start.y, goal.y)),
    };
    const next = keeperSide ? inPenaltyArea(candidate, keeperSide, keeperInset) : candidate;
    if (clearPath(start, next, before, after, index)) return next;
  }
  return start;
}

function compile(script: MatchScript) {
  const { players, actions } = script;
  const indices = new Map(players.map((player, index) => [player.id, index]));
  const homes = players.map((player) => player.home);
  const parked = players.map(parking);
  const profiles = players.map(({ id }) => {
    // Senaryo kimliği ve oyuncu kimliği, gizli maç tohumuna ihtiyaç bırakmaz.
    let hash = 2166136261;
    for (const char of script.matchId + "/" + id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    const rng = createRng(hash >>> 0);
    // Mevcut hız ve ivme tavanları korunur.
    return { reactionMs: 100 + 500 * rng(), pace: (0.92 + 0.16 * rng()) / 1.08 };
  });
  const previousGoals: (PitchPoint | undefined)[] = [];
  const steering: (number | undefined)[] = [];
  const sideChanges: { time: number; side?: Side }[] = [{ time: -Infinity }];
  // Sözleşmede yedek listesi yok. İlk değişikliğinde oyuna giren oyuncu kenarda başlar.
  const firstChange = new Map<string, "in" | "out">();
  for (const action of actions) {
    if (action.kind !== "substitution") continue;
    if (action.actor && !firstChange.has(action.actor)) firstChange.set(action.actor, "out");
    if (action.target && !firstChange.has(action.target)) firstChange.set(action.target, "in");
  }
  const off = players.map((player) => firstChange.get(player.id) === "in");
  const startingKickoff = actions[0]?.kind === "kickoff" && actions[0].t === 0 && actions[0].kickoffPositions !== undefined
    ? actions[0] : undefined;
  const startingFormation = startingKickoff?.kickoffPositions;
  const initial: PitchPoint[] = [];
  players.forEach((player, i) => {
    const initialGoal = startingFormation?.[player.id] ?? (off[i] ? parked[i]! : homes[i]!);
    const start = !off[i] && player.role === "GK" ? inPenaltyArea(initialGoal, player.side, KEEPER_INSET) : initialGoal;
    let point = start;
    for (let offset = 1; !clearPath(point, point, initial, [], -1); offset++) {
      point = { x: start.x, y: start.y + offset * (start.y > 34 ? -1 : 1) * CLEARANCE };
    }
    initial.push(point);
  });

  const frames: Frame[] = [{
    time: 0, points: initial, speeds: players.map(() => 0),
    referee: { x: CENTER.x - 12, y: CENTER.y + 9 }, off: [...off],
    facings: players.map((player) => player.side === "home" ? 0 : Math.PI),
    distances: players.map(() => 0), curves: [], stopTimes: [], targetFacings: [], retreating: [],
  }];
  const first = actions[0];
  const firstActor = first?.actor === undefined ? undefined : indices.get(first.actor);
  const initialBall = first?.ball?.from ?? (first?.kind === "save" && firstActor !== undefined ? initial[firstActor]! : CENTER);
  const possessions: Possession[] = [{ point: initialBall }];
  let before = initial;
  let time = 0;
  const exits: (PitchPoint | undefined)[] = [];
  const injuryExits = new Map<number, number>();

  let celebration: ReturnType<typeof planCelebration> | undefined;

  function planCelebration(action: ScriptAction, scorer: number, ball: PitchPoint) {
    const origin = before[scorer]!;
    // Tribünün orta çizgiye yakın bölümü, sevinçten sonra santraya yetişmeyi sağlar.
    const rally = { x: clamp(origin.x, 33, 72), y: origin.y < CENTER.y ? 2 : 66 };
    const teammates = players.flatMap((player, i) =>
      i !== scorer && !off[i] && player.side === action.side && player.role !== "GK" ? [i] : []);
    teammates.sort((a, b) => metresBetween(before[a]!, rally) - metresBetween(before[b]!, rally));
    // Şutun tohumlu bitiş noktası sevinç seçimini de belirler.
    const rng = createRng(Math.round((ball.x + 137 * ball.y) * 1e6) >>> 0);
    const spots = new Map([[scorer, rally]]);
    const reactions = new Map<number, PlayerPosition["reaction"]>([[scorer, rng() < 0.5 ? "knee_slide" : "arms_raised"]]);
    const group = teammates.slice(0, 3 + Math.floor(rng() * 3));
    const inward = Math.atan2(CENTER.y - rally.y, CENTER.x - rally.x);
    const ring = group.map((_, i) => {
      const angle = inward + (i - (group.length - 1) / 2) * 0.62;
      return { x: rally.x + 2.25 * Math.cos(angle), y: rally.y + 2.25 * Math.sin(angle) };
    });
    for (const i of group) {
      ring.sort((a, b) => metresBetween(before[i]!, a) - metresBetween(before[i]!, b));
      spots.set(i, ring.shift()!);
      reactions.set(i, "team_celebration");
    }
    return { spots, reactions };
  }

  function handshakeSpots() {
    const away = players.flatMap((player, i) => !off[i] && player.side === "away" ? [i] : []);
    const spots = new Map<number, PitchPoint>();
    players.forEach((player, i) => {
      if (off[i] || player.side !== "home" || !away.length) return;
      const start = before[i]!;
      away.sort((a, b) => metresBetween(start, before[a]!) - metresBetween(start, before[b]!));
      const partner = away.shift()!;
      const end = before[partner]!;
      const gap = Math.min(0.5, 0.55 / Math.max(metresBetween(start, end), 0.01));
      spots.set(i, between(start, end, 0.5 - gap));
      spots.set(partner, between(start, end, 0.5 + gap));
    });
    return spots;
  }

  function advance(
    until: number, possession: Possession, action?: ScriptAction, upcoming?: ScriptAction,
    goalKickoff?: ScriptAction, netPickup?: ScriptAction,
  ) {
    const actorIndex = action?.actor === undefined ? undefined : indices.get(action.actor);
    const ownerIndex = possession.owner === undefined ? undefined : indices.get(possession.owner);
    const chaserIndex = possession.chaser === undefined ? undefined : indices.get(possession.chaser);
    const ownerSide = ownerIndex === undefined ? undefined : players[ownerIndex]!.side;
    const duel = isDuel(action) && action?.windupMs !== undefined ? action : undefined;
    const possessionSide = action?.restart || action?.kind === "goal" || action?.kind === "celebration"
      ? sideChanges.at(-1)!.side : (!duel && (action?.ball || action?.kind === "save" || isDuel(action)))
      ? action?.side ?? ownerSide : ownerSide;
    if (time < until && sideChanges.at(-1)!.side !== possessionSide) sideChanges.push({ time, side: possessionSide });
    const restart = action?.restart;
    const kickoff = (restart === "goal" && !action?.ball) || restart === "half_time" ? upcoming
      : action?.kind === "kickoff" ? action : undefined;
    const formation = kickoff?.kickoffPositions;
    const setup = action?.setPiecePositions;
    const foul = action?.kind === "foul";
    const card = action && cardKinds.has(action.kind);
    const injury = action?.kind === "injury";
    const victimIndex = foul && action.target ? indices.get(action.target) : undefined;
    const foulPoint = victimIndex === undefined ? undefined
      : action?.windupMs === undefined ? before[victimIndex] : possession.point;
    const upcomingFoul = upcoming?.kind === "foul" ? action?.ball?.to : undefined;
    const contactPoint = foulPoint ?? upcomingFoul;
    const foulContact = contactPoint
      ? { x: contactPoint.x, y: contactPoint.y + (contactPoint.y < CENTER.y ? 0.98 : -0.98) } : undefined;
    const offender = foul ? action.actor : upcomingFoul ? upcoming?.actor : undefined;
    const duelTime = duel ? duel.t + duel.windupMs! : Infinity;
    const loser = duel?.kind === "tackle" ? duel.target : undefined;
    const approach = actorIndex === undefined ? undefined : before[actorIndex];
    const retreat = approach && loser
      ? Math.atan2(possession.point.y - approach.y, possession.point.x - approach.x) : 0;
    const strikeTime = setup ? action!.t + (action!.windupMs ?? 0) : 0;
    const returningBall = isGoalReturn(action);
    const pickup = netPickup?.ball?.from;
    const goalScene = action?.kind === "goal" || action?.kind === "celebration" || returningBall;
    if (action?.kind === "goal" || (action?.kind === "celebration" && !celebration)) {
      celebration = actorIndex !== undefined && !off[actorIndex]
        ? planCelebration(action, actorIndex, possession.point) : undefined;
    }
    const fullTime = action?.kind === "full_time";
    const handshakeUntil = fullTime ? action.t + Math.min(3500, action.duration / 2) : time;
    const handshakes = fullTime ? handshakeSpots() : undefined;
    const tunnelSpots = fullTime && players.flatMap((_, i) => off[i] ? [] : [i])
      .sort((a, b) => metresBetween(before[a]!, TUNNEL) - metresBetween(before[b]!, TUNNEL))
      .reduce((spots, i, order) => {
        // Geçişi açık tutmak için önce gelenler tünelin daha derinine yürür.
        spots.set(i, { x: TUNNEL.x + (order % 4 - 1.5) * 1.05, y: -7.5 + 1.1 * Math.floor(order / 4) });
        return spots;
      }, new Map<number, PitchPoint>());
    const tunnelScene = action?.kind === "half_time" || fullTime || restart === "half_time_exit";
    const reactions = action?.kind === "celebration" ? new Map<number, PlayerPosition["reaction"]>() : undefined;
    const handshakeReactions = handshakes && new Map<number, PlayerPosition["reaction"]>(
      [...handshakes.keys()].map((i) => [i, "handshake"]));
    if (reactions) {
      celebration?.reactions.forEach((reaction, i) => reactions.set(i, reaction));
      players.forEach((player, i) => {
        if (!off[i] && player.side !== action?.side) reactions.set(i, "disappointed");
      });
    }
    const inactive = [...off];
    if (time < until) frames.at(-1)!.off = inactive;
    while (time < until) {
      const liningUp = time < strikeTime;
      const nextTime = Math.min(until, time + STEP_MS, liningUp ? strikeTime : Infinity,
        time < duelTime ? duelTime : Infinity, time < handshakeUntil ? handshakeUntil : Infinity);
      const ball = action?.ball
        ? ballAlongAction(action, possession.point, time, script.speed ?? 1)
        : possession.point;
      if (time === duelTime && actorIndex !== undefined && !off[actorIndex]
        && metresBetween(before[actorIndex]!, ball) <= DUEL_DISTANCE && sideChanges.at(-1)!.side !== duel?.side) {
        sideChanges.push({ time, side: duel?.side ?? undefined });
      }
      const shakingHands = time < handshakeUntil;
      const settling = formation && (action?.kind === "kickoff" || until - time <= 1200);
      const limit = tunnelScene ? (fullTime ? 3.2 : 2.8) : settling ? 1.8 : formation ? 6 : MAX_SPEED;
      const after: PitchPoint[] = [];
      const frame = frames.at(-1)!;
      frame.reactions = shakingHands ? handshakeReactions : reactions;
      const dt = (nextTime - time) / 1000;
      const speeds: number[] = [];
      const facings: number[] = [];
      players.forEach((player, i) => {
        const start = before[i]!;
        const speed = frame.speeds[i]!;
        const { reactionMs, pace } = profiles[i]!;
        const delayedSide = sideChanges[lastAt(sideChanges, time - reactionMs, (change) => change.time)]!.side;
        const support = formationPosition(player, homes[i]!, ball, delayedSide);
        const nextBall = upcoming?.ball;
        const nextActor = nextBall && upcoming.actor === player.id &&
          (isStrike(upcoming.kind) || upcoming.kind === "dribble" || upcoming.kind === "interception");
        const nextTarget = nextBall && upcoming.target === player.id &&
          (receivingKinds.has(upcoming.kind) || saveContact(upcoming) !== undefined);
        const nextTakeover = upcoming?.actor === player.id &&
          (upcoming.kind === "interception" || upcoming.kind === "tackle");
        const nextPoint = nextActor ? nextBall.from : nextTarget ? nextBall.to
          : nextTakeover ? action?.ball?.to ?? possession.point : undefined;
        const deadline = upcoming && (upcoming.t + (upcoming.kind === "kickoff" || nextTakeover ? 0
          : nextTarget ? upcoming.duration : upcoming.windupMs ?? 0));
        const savingShot = player.role === "GK" && action?.target === player.id &&
          saveContact(upcoming) !== undefined && strikingKinds.has(action.kind);
        const occupied = (action?.actor === player.id && action.kind !== "miss" && action.kind !== "penalty_missed") || (action?.target === player.id &&
          (action.kind === "foul" || cardKinds.has(action.kind)
            || (action.ball && (isStrike(action.kind) || saveContact(action) !== undefined))));
        const preparation = !injury && !occupied && nextPoint && deadline !== undefined &&
          (nextTakeover && action?.kind === "pass" && !action.target ||
            deadline - time <= approachMs(metresBetween(start, nextPoint)) + 450);
        const holding = (i === ownerIndex || i === chaserIndex) && (!action?.ball || time < action.t + (action.windupMs ?? 0))
          && action?.kind !== "celebration" && action?.kind !== "half_time" && action?.kind !== "full_time";
        const scoringSide = returningBall ? player.side !== action!.side : player.side === action?.side;
        const groupSpot = goalScene && scoringSide ? celebration?.spots.get(i) : undefined;
        const pickupPoint = netPickup?.actor === player.id && pickup
          ? action?.kind === "goal" ? pickup : inPenaltyArea(pickup, player.side)
          : returningBall && i === actorIndex && time < action!.t + (action!.windupMs ?? 0) ? action!.ball!.from
          : undefined;
        const tunnelSpot = tunnelSpots ? tunnelSpots.get(i) ?? TUNNEL : TUNNEL;
        const kickoffTaker = (netPickup && player.id === goalKickoff?.actor) ||
          (restart === "half_time" && player.id === kickoff?.actor);
        const sceneSpot = tunnelScene ? (shakingHands ? handshakes?.get(i) ?? start : tunnelSpot)
          : pickupPoint ? pickupPoint
          : kickoffTaker ? CENTER
          : goalScene ? groupSpot ?? goalKickoff?.kickoffPositions?.[player.id] ?? homes[i]!
          : undefined;
        const setPieceSpot = liningUp && !savingShot ? setup?.[player.id] : undefined;
        const exit = exits[i];
        const contact = player.id === offender ? foulContact : undefined;
        const losingBall = player.id === loser;
        // Topu kaybeden oyuncu temasın ardından dengesini toplamak için geri adım atar.
        const recoil = losingBall ? (time < duelTime ? 0.55 : 1.7) : 0;
        const duelSpot = losingBall ? { x: ball.x + recoil * Math.cos(retreat), y: ball.y + recoil * Math.sin(retreat) }
          : duel && i === actorIndex ? ball : undefined;
        // Santraya dönerken çemberin içindekiler önce en yakın kenardan çıkar.
        const circleDistance = formation && player.side !== kickoff?.side ? metresBetween(start, CENTER) : Infinity;
        const ownDirection = player.side === "home" ? -1 : 1;
        const circleAngle = circleDistance < 9.35
          ? clamp(Math.atan2(start.y - CENTER.y, Math.abs(start.x - CENTER.x)), -1.49, 1.49) : undefined;
        const formationGoal = circleAngle === undefined ? formation?.[player.id]
          : { x: CENTER.x + ownDirection * 9.65 * Math.cos(circleAngle), y: CENTER.y + 9.65 * Math.sin(circleAngle) };
        const assignedGoal = exit ?? (off[i] ? parked[i]! : injury ? start :
          sceneSpot ?? contact ?? setPieceSpot ?? formationGoal ?? duelSpot ??
          (holding && !occupied ? ball : preparation ? nextPoint :
            destination(player, homes[i]!, start, action, ball, time, support)));
        const previousGoal = previousGoals[i];
        const attackingBall = occupied || preparation || holding || duelSpot !== undefined || contact !== undefined || setPieceSpot !== undefined;
        const freeMovement = !injury && !off[i] && !attackingBall && !formation && !sceneSpot && player.role !== "GK"
          && action?.kind !== "celebration" && action?.kind !== "half_time" && action?.kind !== "full_time";
        const goal = freeMovement && previousGoal
          ? between(previousGoal, assignedGoal, 1 - Math.exp(-dt / 0.42)) : assignedGoal;
        previousGoals[i] = goal;
        // Topa temas için senaryonun kullandığı hız profilini koru.
        const paceFactor = attackingBall ? 1 : pace;
        const acceleration = ACCELERATION * paceFactor;
        const behindGoal = start.x < 0 || start.x > 105;
        const keeperSide = !off[i] && !injury && !behindGoal && !tunnelScene && !pickupPoint && player.role === "GK" ? player.side : undefined;
        const keeperInset = setPieceSpot && (setPieceSpot.x === 0 || setPieceSpot.x === 105) ? 0 : KEEPER_INSET;
        const bounded = keeperSide ? inPenaltyArea(goal, keeperSide, keeperInset)
          : off[i] || pickupPoint || tunnelScene ? goal : { x: clamp(goal.x, 0, 105), y: clamp(goal.y, 0, 68) };
        const length = Math.hypot(bounded.x - start.x, bounded.y - start.y);
        const canStop = speed > 0 && length <= speed * dt / 2 &&
          length + 1e-9 >= speed ** 2 / (2 * acceleration);
        // Son 1,5 metrede yana adımdan uzanmaya geçer.
        const preparingKickoff = (kickoffTaker || returningBall && player.id === goalKickoff?.actor)
          && (!returningBall || until - time > 1200);
        const injuryExit = exit && injuryExits.get(i);
        // Aksayan adımlar sırayla yavaşlar ve hızlanır.
        const exitLimit = injuryExit === undefined ? 3.4
          : (3.2 + 0.45 * Math.sin((time - injuryExit) * 2 * Math.PI / 900)) * (script.speed ?? 1);
        const keeperLimit = exit ? exitLimit : pickupPoint || preparingKickoff ? MAX_SPEED : savingShot ? (length > 1.5 ? 4 : limit) : goalScene && !groupSpot ? 2.9 : limit;
        const speedLimit = keeperLimit * (injuryExit === undefined ? paceFactor : 1);
        const next = canStop || (!speed && length < 1e-6) ? 0 : nextSpeed(speed, length, dt, speedLimit, acceleration);
        const distance = canStop ? length : (speed + next) * dt / 2;
        const desiredFacing = length > 1e-6 ? Math.atan2(bounded.y - start.y, bounded.x - start.x) : undefined;
        // Hedef oyuncunun konumunu geçerken bile direksiyon bir karede tersine dönmesin.
        const previousFacing = steering[i];
        const limitSteering = freeMovement || setPieceSpot !== undefined;
        const targetFacing = desiredFacing === undefined || !limitSteering || previousFacing === undefined
          ? desiredFacing
          : previousFacing + clamp(angleBetween(desiredFacing, previousFacing), -STEERING_RATE * dt, STEERING_RATE * dt);
        steering[i] = targetFacing ?? previousFacing;
        const point = targetFacing === undefined ? start
          : savingShot ? between(start, bounded, Math.min(1, distance / length))
          : walk(start, bounded, distance, before, after, i, targetFacing, keeperSide, keeperInset);
        frame.stopTimes.push(canStop && point !== start ? 2 * length / speed : dt);
        after.push(point);
        const endSpeed = point === start ? Math.max(0, speed - acceleration * dt) : next;
        speeds.push(endSpeed);
        frame.targetFacings.push(targetFacing ?? null);
        const facing = frame.facings[i]!;
        const path = (preparation && nextActor ? nextBall : undefined) ?? (action?.actor === player.id && isStrike(action.kind) ? action.ball : undefined);
        const moving = point !== start;
        const travelFacing = moving ? Math.atan2(point.y - start.y, point.x - start.x) : facing;
        const ballFacing = Math.atan2(ball.y - start.y, ball.x - start.x);
        const endPace = (speed + endSpeed) / 2;
        const retreating = !off[i] && !groupSpot && !shakingHands && !path && moving && player.role === "DF" && endPace < 4.5
          && Math.abs(angleBetween(travelFacing, ballFacing)) > RETREAT_ANGLE;
        frame.retreating.push(retreating);
        const lookAtBall = !(injury && i === actorIndex) && !off[i] && (!sceneSpot || !moving || retreating)
          && (player.role === "GK" || endPace < 2 || retreating);
        const heading = path ? Math.atan2(path.to.y - path.from.y, path.to.x - path.from.x)
          : lookAtBall ? ballFacing : travelFacing;
        const turn = angleBetween(heading, facing);
        facings.push(facing + clamp(turn, -TURN_RATE * dt, TURN_RATE * dt));
      });
      const incident = (card || injury) && actorIndex !== undefined ? after[actorIndex]! : contactPoint;
      const focus = incident ?? ball;
      const side = focus.y > 68 - focus.x * 68 / 105 ? 1 : -1;
      const refereeGoal = incident
        ? { x: clamp(focus.x - 1.8 * side, 0, 105), y: clamp(focus.y - 0.8 * side, 0, 68) }
        : diagonalRefereeTarget(focus, side);
      const refereeDistance = metresBetween(frame.referee, refereeGoal);
      const referee = between(frame.referee, refereeGoal, Math.min(1, 7 * dt / Math.max(0.01, refereeDistance)));
      frames.push({ time: nextTime, points: after, speeds, facings, referee, off: inactive,
        distances: [], curves: [], stopTimes: [], targetFacings: [], retreating: [] });
      before = after;
      time = nextTime;
    }
  }

  actions.forEach((action, i) => {
    const previous = possessions[i]!;
    advance(action.t, previous, undefined, action);
    const actor = action.actor === undefined ? undefined : indices.get(action.actor);
    const target = action.target === undefined ? undefined : indices.get(action.target);
    if (actor !== undefined && action.kind === "substitution") off[actor] = true;
    if (target !== undefined && action.kind === "substitution" && !injuryExits.has(target)) {
      off[target] = false;
      if (actor !== undefined) homes[target] = homes[actor]!;
    }
    const end = Math.min(action.t + action.duration, actions[i + 1]?.t ?? script.durationMs);
    const current = possessionDuring(action, previous);
    const goalIndex = action.kind === "goal" ? i : actions[i + 1]?.kind === "goal" ? i + 1 : undefined;
    const celebrationIndex = goalIndex !== undefined ? goalIndex + (isGoalReturn(actions[goalIndex + 1]) ? 2 : 1)
      : isGoalReturn(action) ? i + 1 : i;
    const restartIndex = actions[celebrationIndex]?.kind === "celebration" ? celebrationIndex + 1 : undefined;
    const goalKickoff = restartIndex !== undefined && actions[restartIndex]?.restart === "goal"
      && actions[restartIndex + 1]?.kind === "kickoff" ? actions[restartIndex + 1] : undefined;
    const netPickup = goalIndex === undefined ? undefined : actions[goalIndex + 1];
    advance(end, current, action, actions[i + 1], goalKickoff, isGoalReturn(netPickup) ? netPickup : undefined);
    if (action.kind === "celebration") celebration = undefined;
    if (actor !== undefined && action.kind === "red_card") {
      const point = before[actor]!;
      exits[actor] = { x: point.x, y: point.y < CENTER.y ? -2 : 70 };
      off[actor] = true;
    }
    if (action.kind === "injury") {
      if (actor !== undefined && !injuryExits.has(actor)) {
        const point = before[actor]!;
        exits[actor] = { x: point.x, y: point.y <= CENTER.y ? -2 : 70 };
        injuryExits.set(actor, end);
        off[actor] = true;
      }
      const nextStart = actions[i + 1]?.t ?? script.durationMs;
      advance(Math.min(nextStart, action.t + 20_000 / (script.speed ?? 1)), current, action);
    }
    const possession = { ...possessionAfter(action, current) };
    const owner = possession.owner === undefined ? undefined : indices.get(possession.owner);
    if (possession.owner !== undefined &&
      (owner === undefined || off[owner] || metresBetween(before[owner]!, possession.point) > CONTROL_DISTANCE)) {
      // Geç kalan oyuncuya topu kaydırma. Topun yanına en yakın aktif oyuncu gider.
      const nearest = players.reduce<number | undefined>((best, player, index) => {
        if (off[index]) return best;
        if (player.role === "GK" && metresBetween(possession.point, inPenaltyArea(possession.point, player.side)) > 0.01)
          return best;
        return best === undefined || metresBetween(before[index]!, possession.point) < metresBetween(before[best]!, possession.point)
          ? index : best;
      }, undefined);
      possession.owner = undefined;
      possession.chaser = nearest === undefined ? undefined : players[nearest]!.id;
    }
    possessions.push(possession);
  });
  advance(script.durationMs, possessions[actions.length]!);
  for (let i = 0; i < frames.length - 1; i++) {
    const start = frames[i]!;
    const end = frames[i + 1]!;
    const before = frames[i - 1] ?? start;
    const after = frames[i + 2] ?? end;
    start.curves = start.points.map((point, j) => curveFor(before.points[j]!, point, end.points[j]!, after.points[j]!));
    end.distances = start.distances.map((distance, j) => distance + arcLength(start.curves[j]!, 1));
  }
  return { frames, possessions, sideChanges };
}

/** İlk kareden önce hesaplamayı tamamlar. Oynatma boyunca senaryo nesnesi sabit tutulur. */
export function prepareMotion(script: MatchScript): void {
  if (!prepared.has(script)) prepared.set(script, compile(script));
}

function onPitch({ x, y }: PitchPoint): boolean {
  return x >= 0 && x <= 105 && y >= 0 && y <= 68;
}

function diagonalRefereeTarget(ball: PitchPoint, side: number): PitchPoint {
  for (const [dx, dy] of [[-side, -side], [side, side], [-side, side], [side, -side]] as const) {
    const point = { x: ball.x + 12 * dx, y: ball.y + 9 * dy };
    if (onPitch(point)) return point;
  }
  return CENTER;
}

const refereeDirections = Array.from({ length: 16 }, (_, i) => ({
  x: Math.cos(i * Math.PI / 8), y: Math.sin(i * Math.PI / 8),
}));

function clearRefereePoint(point: PitchPoint, players: readonly PitchPoint[]): PitchPoint {
  const clear = (candidate: PitchPoint) => onPitch(candidate)
    && players.every((player) => (candidate.x - player.x) ** 2 + (candidate.y - player.y) ** 2 >= 1.5 ** 2);
  if (clear(point)) return point;
  for (let radius = 0.5; radius <= 9; radius += 0.5) {
    for (const direction of refereeDirections) {
      const candidate = { x: point.x + direction.x * radius, y: point.y + direction.y * radius };
      if (clear(candidate)) return candidate;
    }
  }
  for (let x = 0; x <= 105; x += 3) {
    for (let y = 0; y <= 68; y += 3) {
      const candidate = { x, y };
      if (clear(candidate)) return candidate;
    }
  }
  return point;
}

/** Saha hakeminin konumu ve kart işareti. Koordinatlar metre cinsindendir. */
export function refereeAt(script: MatchScript, ms: number, motion = positionsAt(script, ms)) {
  prepareMotion(script);
  const { frames } = prepared.get(script)!;
  const time = clamp(Number.isNaN(ms) ? 0 : ms, 0, script.durationMs);
  const index = lastAt(frames, time, (frame) => frame.time);
  const from = frames[index]!;
  const to = frames[index + 1] ?? from;
  const elapsed = to.time - from.time;
  const point = clearRefereePoint(between(from.referee, to.referee, elapsed ? (time - from.time) / elapsed : 0),
    Object.values(motion.players));
  const action = script.actions[lastAt(script.actions, time, (item) => item.t)];
  const active = action && time < action.t + action.duration ? action : undefined;
  const card = active && cardKinds.has(active.kind) ? active.kind === "yellow_card" ? "yellow" : "red" : undefined;
  const focusId = card ? active?.actor : active?.kind === "foul" ? active.target : undefined;
  const focus = (focusId && motion.players[focusId]) || motion.ball;
  const facing = Math.atan2(focus.y - point.y, focus.x - point.x);
  const speed = elapsed ? metresBetween(from.referee, to.referee) * 1000 / elapsed : 0;
  return { ...point, facing, speed, card, clip: card ? "show_card" as const : undefined };
}

/** Yardımcı hakemler kendi yarılarında kale çizgisine en yakın saha oyuncusunu izler. */
export function assistantRefereesAt(script: MatchScript, ms: number, motion = positionsAt(script, ms)) {
  prepareMotion(script);
  const { frames } = prepared.get(script)!;
  const time = clamp(Number.isNaN(ms) ? 0 : ms, 0, script.durationMs);
  const { off } = frames[lastAt(frames, time, (frame) => frame.time)]!;
  let home = CENTER.x;
  let away = CENTER.x;
  script.players.forEach((player, index) => {
    const point = motion.players[player.id];
    if (off[index] || player.role === "GK" || !point || !onPitch(point)) return;
    if (player.side === "home") home = Math.min(home, point.x);
    else away = Math.max(away, point.x);
  });
  return [{ x: home, y: 68.85 }, { x: away, y: -0.85 }] as const;
}

/** x/y/z metre, ms oynatma zamanıdır. Aynı senaryo ve zaman aynı kareyi verir. */
export function positionsAt(script: MatchScript, ms: number): MatchPositions {
  prepareMotion(script);
  const { frames, possessions, sideChanges } = prepared.get(script)!;
  const time = clamp(Number.isNaN(ms) ? 0 : ms, 0, script.durationMs);
  const index = lastAt(frames, time, (frame) => frame.time);
  const from = frames[index]!;
  const to = frames[index + 1] ?? from;
  const elapsed = to.time - from.time;
  const progress = elapsed ? (time - from.time) / elapsed : 0;
  const actionIndex = lastAt(script.actions, time, (action) => action.t);
  const action = script.actions[actionIndex];
  const shot = action?.kind === "save" ? script.actions[actionIndex - 1] : action;
  const diveFrame = shot?.target && strikingKinds.has(shot.kind)
    ? frames[lastAt(frames, shot.t, (frame) => frame.time)] : undefined;
  const possessionSide = sideChanges[lastAt(sideChanges, time, (change) => change.time)]!.side;
  const players: Record<string, PlayerPosition> = Object.create(null);
  script.players.forEach((player, i) => {
    const start = from.points[i]!;
    const end = to.points[i]!;
    const speed = from.speeds[i]!;
    const next = to.speeds[i]!;
    const stopTime = from.stopTimes[i];
    const pace = stopTime ? clamp(elapsed / 1000 * progress / stopTime, 0, 1) : progress;
    const fraction = speed + next ? pace * mix(2 * speed, speed + next, pace) / (speed + next) : pace;
    const currentSpeed = mix(speed, next, pace);
    const curve = from.curves[i];
    const facing = mix(from.facings[i]!, to.facings[i]!, progress);
    const sine = Math.sin(facing);
    const cosine = Math.cos(facing);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lateral = curve?.length ? (-dx * sine + dy * cosine) / curve.length : 0;
    const backward = from.retreating[i] && curve?.length
      ? Math.max(0, -(dx * cosine + dy * sine) / curve.length)
      : 0;
    const threat = player.role === "GK" ? shotAtGoal(player.side, shot) : undefined;
    const diveTarget = threat?.to;
    const diveStart = diveFrame && shot?.target === player.id ? diveFrame.points[i]! : start;
    players[player.id] = {
      ...(curve ? curvedPoint(start, end, curve, fraction) : start),
      facing,
      speed: currentSpeed,
      distance: from.distances[i]! + (curve ? arcLength(curve, fraction) : 0),
      strideOffset: (i * 0.61803398875) % 1,
      goalkeeper: player.role === "GK",
      threatened: action?.kind !== "save" && threat !== undefined,
      lateralSpeed: lateral * currentSpeed,
      backwardSpeed: backward * currentSpeed,
      targetFacing: from.targetFacings[i] ?? null,
      ...(from.reactions?.get(i) && { reaction: from.reactions.get(i) }),
      diveSide: diveTarget ? Math.sign(-(diveTarget.x - diveStart.x) * sine + (diveTarget.y - diveStart.y) * cosine) : 0,
    };
  });

  const completed = !action || time >= action.t + action.duration;
  const possession = completed ? possessions[actionIndex + 1]! : possessionDuring(action, possessions[actionIndex]!);
  const contact = !completed && isDuel(action) && action?.windupMs !== undefined && time >= action.t + action.windupMs;
  const candidate = contact ? action.actor : action?.ball && time >= action.t + (action.windupMs ?? 0)
    && !completed ? undefined : possession.owner ?? possession.chaser;
  const possessionOwner = (ball: PitchPoint) => {
    const player = candidate === undefined ? undefined : players[candidate];
    return player && metresBetween(player, ball) <= (contact ? DUEL_DISTANCE : CONTROL_DISTANCE) ? candidate : undefined;
  };

  if (action?.ball && time <= action.t + action.duration) {
    const p = travelProgress(action, time);
    const path = action.ball;
    const startZ = saveContact(action);
    const endZ = strikingKinds.has(action.kind) && action.target
      ? saveContact(script.actions[actionIndex + 1]) : undefined;
    const raisedDelivery = receivingKinds.has(action.kind) && path.shot;
    const crossing = path.shot?.crossing;
    const impact = path.shot?.netImpact;
    const first = crossing && p <= crossing.progress ? p / crossing.progress : undefined;
    const shotZ = crossing && (first !== undefined
      ? mix(path.shot!.startZ, crossing.z, first) + 4 * path.shot!.arc * first * (1 - first)
      : impact && p <= impact.progress
        ? mix(crossing.z, impact.z, (p - crossing.progress) / (impact.progress - crossing.progress))
        : mix((impact ?? crossing).z, 0, (p - (impact ?? crossing).progress) / (1 - (impact ?? crossing).progress)));
    const z = shotZ ?? (isHeldSave(action) ? startZ! : startZ !== undefined || endZ !== undefined || raisedDelivery
      ? mix(path.shot?.startZ ?? 0, endZ ?? 0, p) + 4 * (path.shot?.arc ?? 0) * p * (1 - p)
      : 4 * path.height * p * (1 - p));
    const ball = { ...ballAlongAction(action, possessions[actionIndex]!.point, time, script.speed ?? 1, p), z };
    return { players, possessionSide, possessionOwner: possessionOwner(ball), ball };
  }
  const ball = possession.point;
  return { players, possessionSide, possessionOwner: possessionOwner(ball), ball: { x: ball.x, y: ball.y, z: 0 } };
}
