import "server-only";

import { conditionRecoveryBonus } from "@futballion/facilities";
import type { SupabaseClient } from "@supabase/supabase-js";
import { FACILITY_MIN_LEVEL, type Fixture, type PlayerAttributes } from "@futballion/shared";
import { calculateTrainingUpdates, DEFAULT_TRAINING_PLAN, type TrainingPlan } from "./development";

type DueSession = TrainingPlan & {
  id: string;
  club_id: string;
  duration: number;
  player_ids: string[];
  second: boolean;
};

export async function runCompletedTraining(client: SupabaseClient, cutoff: string): Promise<boolean> {
  const materialized = await client.rpc("materialize_due_training", { cutoff });
  if (materialized.error?.code === "PGRST202") return false;
  if (materialized.error) throw materialized.error;

  for (;;) {
    const { data: session, error } = await client.rpc("next_completed_training", { cutoff })
      .maybeSingle().overrideTypes<DueSession, { merge: false }>();
    if (error) throw error;
    if (!session) return true;

    const selected = client.from("players").select("*").eq("club_id", session.club_id);
    const [club, squad, timing] = await Promise.all([
      client.from("clubs").select("facilities").eq("id", session.club_id).single(),
      session.player_ids.length ? selected.in("id", session.player_ids) : selected,
      client.from("training_sessions").select("starts_at").eq("id", session.id).single(),
    ]);
    if (club.error || squad.error) throw new Error("Antrenman bilgileri alınamadı.");
    const facilities = club.data.facilities as { trainingGround?: { level?: number }; fitnessCenter?: { level?: number } };
    const players = squad.data.map(({ id, age, condition, attributes, condition_updated_at }) => ({
      id, age, condition, conditionUpdatedAt: condition_updated_at as string | undefined, attributes: attributes as PlayerAttributes,
    }));
    if (timing.error) throw timing.error;
    const recovery = players.some(({ conditionUpdatedAt }) => conditionUpdatedAt) ? {
      at: new Date(Date.parse(timing.data.starts_at) + session.duration * 60_000).toISOString(),
      hourlyBonus: conditionRecoveryBonus(facilities.fitnessCenter?.level ?? FACILITY_MIN_LEVEL),
    } : undefined;
    const updates = calculateTrainingUpdates(
      players, { intensity: session.intensity, focus: session.focus },
      facilities.trainingGround?.level ?? FACILITY_MIN_LEVEL, session.id, session, recovery,
    );
    const applied = await client.rpc("apply_training_session", { target_session: session.id, player_updates: updates });
    if (applied.error) throw new Error("Oyuncu gelişimi kaydedilemedi.", { cause: applied.error });
  }
}

// Yeni migration henüz yüklenmediyse mevcut maç günü antrenmanı sürer.
export async function runLegacyTraining(client: SupabaseClient, fixture: Pick<Fixture, "id" | "homeClubId" | "awayClubId">) {
  for (const clubId of [fixture.homeClubId, fixture.awayClubId]) {
    const [club, plan, squad] = await Promise.all([
      client.from("clubs").select("facilities").eq("id", clubId).single(),
      client.from("training_plans").select("plan").eq("club_id", clubId).maybeSingle(),
      client.from("players").select("id, age, attributes, condition").eq("club_id", clubId),
    ]);
    if (club.error || plan.error || squad.error) throw new Error("Antrenman bilgileri alınamadı.");
    const facilities = club.data.facilities as { trainingGround?: { level?: number }; fitnessCenter?: { level?: number } };
    const players = squad.data.map(({ id, age, attributes, condition }) => ({
      id, age, attributes: attributes as PlayerAttributes, condition,
    }));
    const { error } = await client.rpc("apply_matchday_training", {
      target_fixture_id: fixture.id, target_club_id: clubId,
      player_updates: calculateTrainingUpdates(players, (plan.data?.plan as TrainingPlan | undefined) ?? DEFAULT_TRAINING_PLAN,
        facilities.trainingGround?.level ?? FACILITY_MIN_LEVEL, fixture.id),
    });
    if (error) throw error;
  }
}
