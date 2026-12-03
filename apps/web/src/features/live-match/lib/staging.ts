import { isHeldSave, isStrike, positionsAt, type PlayerPosition } from "@futballion/match-motion";
import { actionAt, type MatchScript, type ScriptAction } from "@futballion/match-script";
import { actionLayer, characterAnimation, strikeTime } from "../../match-3d/character/animation-controller";
import { animationContact } from "../../match-3d/character/animation-contact";
import { headerLift, impactAt, smoothWeight } from "../../match-3d/character/animation-keyframes";
import { bodyFor } from "../../match-3d/character/config";
import { goalClips, goalVisualAt } from "../../match-3d/stadium/goal/goal-playback";

export const BALL_RADIUS = 0.28;

export const prepareGoalStaging = (script: MatchScript) => goalClips(script, BALL_RADIUS);
export const stagedGoalAt = goalVisualAt;

export function playerAnimation(action: ScriptAction | undefined, ms: number, playerId: string) {
  return action?.actor === playerId && ms >= action.t && ms < action.t + action.duration
    ? action
    : undefined;
}

const reactionClips = {
  knee_slide: "celebration",
  arms_raised: "goal",
  team_celebration: "team_celebration",
  disappointed: "miss",
  handshake: "handshake",
} as const;

export function playerAnimationFrame(action: ScriptAction | undefined, ms: number, motion: PlayerPosition, playerId: string, teammate = false, previous?: PlayerPosition) {
  const active = action && ms >= action.t && ms < action.t + action.duration ? action : undefined;
  const reaction = active?.kind === "foul" && active.target === playerId ? "fall"
    : motion.reaction ? reactionClips[motion.reaction]
    : teammate && active?.kind === "goal" ? "team_celebration" : undefined;
  const actorAction = playerAnimation(active, ms, playerId);
  const reactionAction = active && reaction === "handshake"
    ? { ...active, duration: Math.min(3500, active.duration / 2) } : active;
  let override = reactionAction && reaction ? actionLayer(reactionAction, reaction, ms, null) : undefined;
  if (override && motion.reaction === "disappointed") override.weight *= 0.45;
  if (actorAction && isHeldSave(actorAction)) {
    const contact = impactAt("save") ?? 0.43;
    const settle = smoothWeight((ms - actorAction.t) / 350);
    override = { name: "catch", phase: contact + (0.72 - contact) * settle, weight: 1 };
  } else if (actorAction?.kind === "pass" && actorAction.ball?.shot && motion.goalkeeper) {
    override = actionLayer(actorAction, "distribute", ms);
  }
  return characterAnimation(motion, ms, actorAction, override, previous);
}

export function playerLift(action: ScriptAction | undefined, ms: number, playerId: string) {
  if (action?.kind !== "header" || !playerAnimation(action, ms, playerId)) return 0;
  const impact = strikeTime(action);
  return impact === undefined ? 0 : headerLift(ms - impact);
}

export function playerFacing(player: PlayerPosition, _action?: ScriptAction) {
  void _action;
  return player.facing;
}

export function officialAnimation(action: ScriptAction | undefined, ms: number) {
  const signal = action?.kind === "offside" ? "offside" : action?.kind === "yellow_card" || action?.kind === "red_card"
    ? action.kind : action?.kind === "kickoff" || action?.kind === "half_time" || action?.kind === "full_time" ? "whistle" : undefined;
  return action && signal ? actionLayer(action, signal, ms, null) : undefined;
}

const WINDUP_MS = 300;
const groundPasses = new Set(["kickoff", "pass", "free_kick", "long_ball", "corner"]);

export function ballRelease(script: MatchScript, action?: ScriptAction, withRootMotion = false) {
  if (!action?.ball || !action.actor || (!isStrike(action.kind) && action.kind !== "tackle" && action.kind !== "interception" && action.kind !== "save")) return;
  const ms = strikeTime(action);
  if (ms === undefined) return;
  const player = positionsAt(script, ms).players[action.actor];
  if (!player || (action.kind !== "header" && action.windupMs !== undefined &&
    Math.hypot(player.x - action.ball.from.x, player.y - action.ball.from.y) > 1.2)) return;
  if (action.kind === "pass" && action.ball.shot && player.goalkeeper) {
    return { ms, contact: { ...action.ball.from, z: action.ball.shot.startZ } };
  }
  const animation = characterAnimation(player, ms, action);
  const part = action.kind === "header" ? "head" : action.kind === "save" ? "hands" : "foot";
  // Temas, sahada çizilen oyuncunun aynı gövde ölçüleri ve iskeletiyle hesaplanır.
  const { point, forward: normal } = animationContact(part, bodyFor(action.actor), animation);
  const facing = player.facing;
  // Kafa temasında topun merkezi, stilize başın ön yüzüne yakın kalır.
  const offset = part === "head" && withRootMotion ? 0.03 : BALL_RADIUS;
  const forward = point.z + normal.z * offset;
  const lateral = point.x + normal.x * offset;
  const height = point.y + normal.y * offset + (withRootMotion ? playerLift(action, ms, action.actor) : 0);
  return {
    ms,
    contact: {
      x: player.x + forward * Math.cos(facing) + lateral * Math.sin(facing),
      y: player.y + forward * Math.sin(facing) - lateral * Math.cos(facing),
      z: part === "head" && !withRootMotion && action.ball.shot ? action.ball.shot.startZ
        : Math.max(0, height - BALL_RADIUS - (!withRootMotion && part === "head" ? 0.42 : 0)),
    },
  };
}

const aerialDeliveries = new Set(["long_ball", "corner", "pass"]);

function headerDelivery(script: MatchScript, delivery: ScriptAction | undefined, header: ScriptAction) {
  if (!delivery?.ball || !aerialDeliveries.has(delivery.kind) || !header.ball) return;
  if (Math.hypot(delivery.ball.to.x - header.ball.from.x, delivery.ball.to.y - header.ball.from.y) > 0.01) return;
  const strike = ballRelease(script, header, true);
  const launch = strikeTime(delivery);
  if (!strike || launch === undefined || strike.ms <= launch) return;
  const from = ballRelease(script, delivery, true)?.contact ?? { ...delivery.ball.from, z: delivery.ball.shot?.startZ ?? 0 };
  return { launch, from, strike, arc: Math.max(delivery.ball.shot?.arc ?? delivery.ball.height, 1.5) };
}

const headerDeliveries = new WeakMap<MatchScript, Map<ScriptAction, NonNullable<ReturnType<typeof headerDelivery>>>>();

function incomingHeader(script: MatchScript, action?: ScriptAction) {
  if (!action || (action.kind !== "header" && !aerialDeliveries.has(action.kind))) return;
  let deliveries = headerDeliveries.get(script);
  if (!deliveries) {
    deliveries = new Map();
    for (const [index, header] of script.actions.entries()) {
      if (header.kind !== "header") continue;
      const delivery = script.actions[index - 1];
      const incoming = headerDelivery(script, delivery, header);
      if (delivery && incoming) {
        deliveries.set(delivery, incoming);
        deliveries.set(header, incoming);
      }
    }
    headerDeliveries.set(script, deliveries);
  }
  return deliveries.get(action);
}

const CONTROL_MS = 200;
const BOUNCE_RESTITUTION = 0.5;
const BOUNCE_SPEED = 0.7;
type BallRelease = NonNullable<ReturnType<typeof ballRelease>>;

const receptionPoints = new WeakMap<MatchScript, WeakMap<ScriptAction, { x: number; y: number } | undefined>>();

function receptionPoint(script: MatchScript, action: ScriptAction) {
  if (!action.target || !action.ball || !groundPasses.has(action.kind) || incomingHeader(script, action)) return;
  let points = receptionPoints.get(script);
  if (!points) {
    points = new WeakMap();
    receptionPoints.set(script, points);
  }
  if (!points.has(action)) {
    const receiver = positionsAt(script, action.t + action.duration).players[action.target];
    points.set(action, receiver && {
      x: receiver.x + 0.5 * Math.cos(receiver.facing),
      y: receiver.y + 0.5 * Math.sin(receiver.facing),
    });
  }
  return points.get(action);
}

function deliveryMotion(action: ScriptAction, ms: number, release: BallRelease) {
  const duration = action.t + action.duration - release.ms;
  const elapsed = Math.max(0, Math.min(duration, ms - release.ms));
  const arc = action.ball?.shot?.arc ?? action.ball?.height ?? 0;
  if (duration <= 0) return { travel: 1, z: 0, roll: 0 };
  const controlMs = Math.min(CONTROL_MS, duration * 0.3);
  const control = Math.max(0, (elapsed - duration + controlMs) / controlMs);
  if (arc <= 0) {
    const p = elapsed / duration;
    const travel = p * (2 - p);
    return { travel, z: release.contact.z * (1 - travel) ** 4, roll: travel };
  }

  // İlk sekmenin süresi dikey hızla, tepe yüksekliği ise hızın karesiyle azalır.
  const flightMs = (duration - controlMs) / (1 + BOUNCE_RESTITUTION);
  const bounceMs = flightMs * BOUNCE_RESTITUTION;
  const distance = flightMs + BOUNCE_SPEED * (bounceMs + controlMs / 2);
  if (elapsed < flightMs) {
    const p = elapsed / flightMs;
    return { travel: elapsed / distance, z: (release.contact.z + 4 * arc * p) * (1 - p), roll: 0 };
  }
  const bounce = Math.min(1, (elapsed - flightMs) / bounceMs);
  const height = (arc + release.contact.z / 4) * BOUNCE_RESTITUTION ** 2;
  const roll = BOUNCE_SPEED * controlMs * control * (1 - control / 2) / distance;
  return {
    travel: (flightMs + BOUNCE_SPEED * bounceMs * bounce) / distance + roll,
    z: 4 * height * bounce * (1 - bounce),
    roll,
  };
}

export function ballShadowAt(height: number) {
  const fade = Math.max(0, height) / 5;
  return { opacity: 1 / (1 + 1.5 * fade), scale: 1 / (1 + 0.45 * fade) };
}

function ballPathAt(
  script: MatchScript,
  action: ScriptAction | undefined,
  ms: number,
  original: ReturnType<typeof positionsAt>["ball"],
  release: ReturnType<typeof ballRelease>,
) {
  const incoming = incomingHeader(script, action);
  // Orta, hazırlık boyunca havada kalır ve inişini kafa temasında tamamlar.
  if (incoming && ms >= incoming.launch && ms < incoming.strike.ms) {
    const { from, strike, arc } = incoming;
    const p = (ms - incoming.launch) / (strike.ms - incoming.launch);
    return {
      x: from.x + (strike.contact.x - from.x) * p,
      y: from.y + (strike.contact.y - from.y) * p,
      z: from.z + (strike.contact.z - from.z) * p + 4 * arc * p * (1 - p),
    };
  }
  if (action && (action.kind === "miss" || action.kind === "penalty_missed")) {
    const stop = actionAt(script, action.t - 0.000001)?.ball?.shot?.stop;
    if (stop) return { ...stop, z: 0 };
  }
  if (action?.kind === "save" && !action.ball && action.actor && ms >= action.t && ms < action.t + action.duration) {
    const contact = strikeTime(action)!;
    const frame = positionsAt(script, ms).players[action.actor];
    if (frame) {
      const { point } = animationContact("hands", bodyFor(action.actor), characterAnimation(frame, ms, action));
      const weight = smoothWeight((ms - contact + 200) / 200) *
        smoothWeight((action.t + action.duration - ms) / 200);
      const yaw = frame.facing;
      return {
        x: original.x + (frame.x + point.z * Math.cos(yaw) + point.x * Math.sin(yaw) - original.x) * weight,
        y: original.y + (frame.y + point.z * Math.sin(yaw) - point.x * Math.cos(yaw) - original.y) * weight,
        z: original.z + (Math.max(0, point.y - BALL_RADIUS) - original.z) * weight,
      };
    }
  }
  if (action?.kind === "free_kick" && action.setPiecePositions && ms >= action.t) {
    const elapsed = ms - action.t;
    const duration = Math.min(1800, Math.max(0, (action.windupMs ?? 0) - 150));
    if (elapsed < duration) {
      const previous = actionAt(script, action.t - 0.000001);
      if (previous?.kind === "miss" || previous?.kind === "penalty_missed") {
        const stop = actionAt(script, previous.t - 0.000001)?.ball?.shot?.stop;
        if (stop) {
          // Auta giden topun son konumundan kale vuruşu noktasına geç.
          const weight = smoothWeight(elapsed / duration);
          return { x: stop.x + (original.x - stop.x) * weight, y: stop.y + (original.y - stop.y) * weight, z: 0 };
        }
      }
    }
  }
  const ball = action?.ball;
  if (action?.kind === "save" && ball?.shot) return original;
  const delivery = !!action && groundPasses.has(action.kind);
  if (action && ball?.shot && (!delivery || ms < (strikeTime(action) ?? action.t)) &&
    ms >= action.t && ms <= action.t + action.duration) {
    const launch = strikeTime(action) ?? action.t;
    release ??= { ms: launch, contact: { ...ball.from, z: ball.shot.startZ } };
    if (ms < launch && (action.kind === "pass" || action.kind === "long_ball")) {
      const drop = action.kind === "long_ball" ? smoothWeight(1 - (launch - ms) / WINDUP_MS) : 0;
      return {
        x: ball.from.x + (release.contact.x - ball.from.x) * drop,
        y: ball.from.y + (release.contact.y - ball.from.y) * drop,
        z: ball.shot.startZ + (release.contact.z - ball.shot.startZ) * drop,
      };
    }
    if (ms >= launch) {
      const progress = Math.min(1, (ms - launch) / (action.t + action.duration - launch));
      const { crossing, netImpact, arc, stop } = ball.shot;
      const end = { ...(stop ?? ball.to), z: 0, progress: 1 };
      const first = crossing ?? end;
      if (progress <= first.progress) {
        const p = progress / first.progress;
        const from = release.contact;
        return {
          x: from.x + (first.x - from.x) * p,
          y: from.y + (first.y - from.y) * p,
          z: !crossing && action.target && (action.kind === "shot" || action.kind === "header" || action.kind === "penalty")
            ? original.z + (from.z - ball.shot.startZ) * (1 - p)
            : from.z + (first.z - from.z) * p + 4 * arc * p * (1 - p),
        };
      }
      const from = netImpact && progress > netImpact.progress ? netImpact : first;
      const to = netImpact && progress <= netImpact.progress ? netImpact : end;
      const p = (progress - from.progress) / (to.progress - from.progress);
      return {
        x: from.x + (to.x - from.x) * p,
        y: from.y + (to.y - from.y) * p,
        z: from.z + (to.z - from.z) * p,
      };
    }
  }
  if (!action || !ball || ms < action.t) return original;
  if (ms >= action.t + action.duration) {
    return delivery ? { ...(receptionPoint(script, action) ?? ball.to), z: 0 } : original;
  }
  if (delivery) release ??= { ms: strikeTime(action) ?? action.t, contact: { ...ball.from, z: ball.shot?.startZ ?? 0 } };
  if (!release) return original;
  if (ms <= release.ms) {
    const start = action.windupMs === undefined ? action.t : Math.max(action.t, release.ms - 150);
    const approach = release.ms - start - (action.windupMs === undefined ? 25 : 0);
    const reach = smoothWeight((ms - start) / Math.max(1, approach));
    if (reach === 1) return release.contact;
    return {
      x: original.x + (release.contact.x - original.x) * reach,
      y: original.y + (release.contact.y - original.y) * reach,
      z: original.z + (release.contact.z - original.z) * reach,
    };
  }

  const progress = (ms - release.ms) / (action.t + action.duration - release.ms);
  const motion = delivery ? deliveryMotion(action, ms, release) : undefined;
  const travel = motion?.travel ?? progress;
  const { contact } = release;
  const end = (delivery && receptionPoint(script, action)) || ball.to;
  return {
    x: contact.x + (end.x - contact.x) * travel,
    y: contact.y + (end.y - contact.y) * travel,
    z: motion?.z ?? (contact.z * (1 - travel) + 4 * ball.height * progress * (1 - progress)),
  };
}

export function stagedBallAt(
  script: MatchScript,
  action: ScriptAction | undefined,
  ms: number,
  original: ReturnType<typeof positionsAt>["ball"],
  release: ReturnType<typeof ballRelease>,
) {
  const ball = ballPathAt(script, action, ms, original, release);
  if (!action || ms < action.t || ms >= action.t + CONTROL_MS) return ball;
  const blendMs = Math.min(CONTROL_MS, (release?.ms ?? strikeTime(action) ?? (action.t + action.duration)) - action.t);
  if (blendMs <= ms - action.t) return ball;
  const previous = actionAt(script, action.t - 0.000001);
  if (!previous?.ball || !previous.target || (!action.setPiecePositions && previous.target !== action.actor) ||
    previous.t + previous.duration !== action.t) return ball;
  const receiver = receptionPoint(script, previous);
  if (!receiver) return ball;
  const weight = 1 - smoothWeight((ms - action.t) / blendMs);
  // Duran top başlarken son karşılama konumundan yerleşime geç.
  const start = action.setPiecePositions ? positionsAt(script, action.t).ball : previous.ball.to;
  return {
    x: ball.x + (receiver.x - start.x) * weight,
    y: ball.y + (receiver.y - start.y) * weight,
    z: ball.z,
  };
}

export function stagedBallSpin(action: ScriptAction, ms: number, release: ReturnType<typeof ballRelease>, script?: MatchScript) {
  if (!action.ball) return { x: 0, y: 0, z: 0 };
  release ??= { ms: strikeTime(action) ?? action.t, contact: { ...action.ball.from, z: 0 } };
  const elapsed = Math.max(0, Math.min(ms, action.t + action.duration) - release.ms);
  if (elapsed === 0) return { x: 0, y: 0, z: 0 };
  const delivery = groundPasses.has(action.kind);
  const motion = delivery ? deliveryMotion(action, ms, release) : undefined;
  const end = (delivery && script && receptionPoint(script, action)) || action.ball.to;
  const dx = end.x - release.contact.x;
  const dy = end.y - release.contact.y;
  const airborne = !delivery || (action.ball.shot?.arc ?? action.ball.height) > 0;
  const turn = (motion?.roll ?? 0) / BALL_RADIUS +
    (airborne ? 0.0015 * elapsed / Math.max(1, Math.hypot(dx, dy)) : 0);
  return { x: dy * turn, y: airborne ? 0.0005 * elapsed : 0, z: -dx * turn };
}
