import { applyTraining, type TrainingOptions } from "@futballion/training";
import type { Player } from "@futballion/shared";

export type TrainingPlan = Pick<TrainingOptions, "focus" | "intensity">;
export type TrainingPlayer = Pick<Player, "id" | "age" | "attributes" | "condition">;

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
  fixtureId: string,
) {
  return players.map((player) => ({
    id: player.id,
    age: player.age,
    previous_attributes: player.attributes,
    attributes: applyTraining(player, {
      ...plan,
      trainingGroundLevel,
      // Antrenman maçtan önce uygulanır, bu fikstürün oynama süresi henüz yoktur.
      minutesPlayed: 0,
      seed: trainingSeed(fixtureId, player.id),
    }).attributes,
  }));
}
