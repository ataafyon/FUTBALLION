import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { FACILITY_MIN_LEVEL, type Fixture, type PlayerAttributes } from "@futballion/shared";
import { calculateTrainingUpdates, DEFAULT_TRAINING_PLAN, type TrainingPlan } from "./development";

type TrainingFixture = Pick<Fixture, "id" | "homeClubId" | "awayClubId">;

/** Cron, oynanma zamanı gelen fikstür için kadroları yüklemeden önce beklemeli. */
export async function runMatchdayTraining(client: SupabaseClient, fixture: TrainingFixture): Promise<void> {
  for (const clubId of [fixture.homeClubId, fixture.awayClubId]) {
    const [club, plan, squad] = await Promise.all([
      client.from("clubs").select("facilities").eq("id", clubId).single(),
      client.from("training_plans").select("plan").eq("club_id", clubId).maybeSingle(),
      client.from("players").select("id, age, attributes, condition").eq("club_id", clubId),
    ]);

    if (club.error || plan.error || squad.error) {
      throw new Error("Antrenman bilgileri alınamadı.");
    }

    const facilities = club.data.facilities as { trainingGround?: { level?: number } };
    const selections = (plan.data?.plan as TrainingPlan | undefined) ?? DEFAULT_TRAINING_PLAN;
    const players = squad.data.map((player) => ({
      id: player.id,
      age: player.age,
      condition: player.condition,
      attributes: player.attributes as PlayerAttributes,
    }));
    const updates = calculateTrainingUpdates(
      players, selections, facilities.trainingGround?.level ?? FACILITY_MIN_LEVEL, fixture.id,
    );

    const { error } = await client.rpc("apply_matchday_training", {
      target_fixture_id: fixture.id,
      target_club_id: clubId,
      player_updates: updates,
    });
    if (error) throw new Error("Oyuncu gelişimi kaydedilemedi.", { cause: error });
  }
}
