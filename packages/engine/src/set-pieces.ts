import { energyPerformance, experienceBonus, type MatchEvent, type MatchResult, type Zone } from "@futballion/shared";
import { isCriticalMoment } from "./critical-moment";
import type { SimulationPlayer } from "./tactics";

export type SetPieceType = "corner" | "free_kick" | "penalty";

export type SimulationEvent = (
  | (MatchEvent & { setPiece?: SetPieceType })
  | (Omit<MatchEvent, "type"> & { type: SetPieceType | "penalty_missed"; setPiece?: never })
) & {
  /** Atak yapan takımın bakış açısıyla saha bölgesi. */
  zone?: Zone;
};

export interface SimulationResult extends Omit<MatchResult, "events"> {
  events: SimulationEvent[];
}

type Skill = "crossing" | "heading" | "positioning" | "shotPower" | "finishing" |
  "decisions" | "reflexes" | "goalkeeperPositioning";

function skill(player: SimulationPlayer, key: Skill): number {
  return (player.attributes?.[key] ?? player.rating) * energyPerformance(player.condition ?? 100);
}

function bestPlayer(
  lineup: readonly SimulationPlayer[],
  score: (player: SimulationPlayer) => number,
  excluded?: SimulationPlayer,
): SimulationPlayer | undefined {
  let best: SimulationPlayer | undefined;
  let bestScore = -Infinity;
  for (const player of lineup) {
    if (player === excluded || player.position === "GK") continue;
    const value = score(player);
    if (value > bestScore) {
      best = player;
      bestScore = value;
    }
  }
  return best;
}

function freeKickSkill(player: SimulationPlayer): number {
  return 0.55 * skill(player, "shotPower") + 0.45 * skill(player, "finishing");
}

function penaltySkill(player: SimulationPlayer): number {
  return 0.7 * skill(player, "finishing") + 0.3 * skill(player, "decisions");
}

function aerialSkill(player: SimulationPlayer): number {
  return 0.7 * skill(player, "heading") + 0.3 * skill(player, "positioning");
}

/** Penaltının gol olma olasılığı (maç içi penaltı ve penaltı atışları aynı kuralı kullanır). */
export function penaltyConversion(taker: SimulationPlayer, keeper: SimulationPlayer | undefined): number {
  const keeperSkill = keeper ? (skill(keeper, "reflexes") + skill(keeper, "goalkeeperPositioning")) / 2 : 30;
  return probability(0.75, penaltySkill(taker) - keeperSkill, 0.003);
}

export function penaltyOrder(lineup: readonly SimulationPlayer[]): SimulationPlayer[] {
  const outfield = lineup.filter((player) => player.position !== "GK")
    .sort((a, b) => penaltySkill(b) - penaltySkill(a) || a.id.localeCompare(b.id));
  return [...outfield, ...lineup.filter((player) => player.position === "GK")];
}

export function classifySetPiece(outcomeRoll: number, foulLocationRoll: number): SetPieceType | undefined {
  if (outcomeRoll < 0.16) return foulLocationRoll < 0.1 ? "penalty" : "free_kick";
  if (outcomeRoll < 0.39) return "corner";
}

function probability(base: number, skillDifference: number, effect: number): number {
  return Math.min(0.98, Math.max(0.02, base + skillDifference * effect));
}

export function resolveSetPiece(
  type: SetPieceType,
  lineup: readonly SimulationPlayer[],
  defendingLineup: readonly SimulationPlayer[],
  shotRoll: number,
  goalRoll: number,
  critical = isCriticalMoment(0, false, type),
) {
  const takerSkill = type === "corner" ? (player: SimulationPlayer) => skill(player, "crossing")
    : type === "free_kick" ? freeKickSkill : penaltySkill;
  const taker = bestPlayer(lineup, takerSkill) ?? lineup[0];
  if (!taker) return;

  const keeper = defendingLineup.find((player) => player.position === "GK");
  const keeperSkill = keeper ? (skill(keeper, "reflexes") + skill(keeper, "goalkeeperPositioning")) / 2 : 30;
  const delivery = takerSkill(taker);
  if (type === "penalty") {
    return {
      takerId: taker.id,
      scorerId: goalRoll < probability(0.75, delivery - keeperSkill, 0.003) * (critical ? 1 + experienceBonus(taker.age ?? 26) : 1) ? taker.id : undefined,
    };
  }

  const shooter = type === "corner" ? bestPlayer(lineup, aerialSkill, taker) ?? taker : taker;
  const finishing = type === "corner" ? aerialSkill(shooter) : delivery;
  const shotQuality = (delivery + finishing) / 2;
  const shot = shotRoll < probability(0.36, shotQuality - 50, 0.003);
  const goal = goalRoll < probability(0.17, finishing - keeperSkill, 0.002) * (critical ? 1 + experienceBonus(shooter.age ?? 26) : 1);
  return { takerId: taker.id, scorerId: shot && goal ? shooter.id : undefined };
}
