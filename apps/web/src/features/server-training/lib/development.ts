import { applyTraining, type TrainingOptions } from "@futballion/training";
import { energyAt, type Player } from "@futballion/shared";
import { createRng } from "@futballion/engine";

export type TrainingPlan = Pick<TrainingOptions, "focus" | "intensity">;
export type TrainingPlayer = Pick<Player, "id" | "age" | "attributes" | "condition" | "conditionUpdatedAt">;

export const DEFAULT_TRAINING_PLAN: Readonly<TrainingPlan> = {
  focus: "attack",
  intensity: "medium",
};

function trainingSeed(fixtureId: string, playerId: string): number {
  let seed = 2166136261;
  for (const character of `${fixtureId}:${playerId}`) {
    seed = Math.imul(seed ^ character.charCodeAt(0), 16777619);
  }
  return seed >>> 0;
}

export function calculateTrainingUpdates(
  players: readonly TrainingPlayer[],
  plan: Readonly<TrainingPlan>,
  trainingGroundLevel: number,
  sessionId: string,
  session?: TrainingOptions["session"],
  recovery?: { at: string; hourlyBonus: number },
) {
  return players.map((player) => {
    const seed = trainingSeed(sessionId, player.id);
    const { attributes, condition, injuryRisk } = applyTraining(recovery ? { ...player, condition: energyAt(player, recovery.at, recovery.hourlyBonus) } : player, {
      ...plan,
      trainingGroundLevel,
      minutesPlayed: 0,
      seed,
      session,
    });
    return {
      id: player.id, age: player.age, previous_attributes: player.attributes,
      previous_condition: player.condition, previous_condition_updated_at: player.conditionUpdatedAt,
      attributes, condition: recovery ? condition : Math.round(condition),
      injured: createRng(seed ^ 0x9e3779b9)() < injuryRisk,
    };
  });
}
