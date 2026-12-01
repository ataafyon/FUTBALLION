import "server-only";

import { FACILITY_MAX_LEVEL, FACILITY_MIN_LEVEL, ROLES, type Role } from "@futballion/shared";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type AcademyTraining = {
  id: string;
  role: Role;
  level: number;
  attributeValue: number;
  startsAt: string;
  completesAt: string;
  status: "training" | "done";
  playerName: string | null;
};

export type AcademyState = {
  clubId: string;
  level: number;
  squadSize: number;
  serverNow: string;
  active: AcademyTraining | null;
  recent: AcademyTraining[];
};

type FacilityJson = { level?: number; upgradeCompletesAt?: string | null } | undefined;

/** Biten inşaatı da sayan güncel akademi seviyesi (sunucudaki finish_due_facilities ile aynı). */
export function academyLevel(facility: FacilityJson, now: Date): number {
  const base = Number.isInteger(facility?.level) ? facility!.level! : FACILITY_MIN_LEVEL;
  const due = facility?.upgradeCompletesAt && Date.parse(facility.upgradeCompletesAt) <= now.getTime();
  return Math.min(Math.max(base + (due ? 1 : 0), FACILITY_MIN_LEVEL), FACILITY_MAX_LEVEL);
}

type TrainingRow = {
  id: string; role: string; level_at_start: number; attribute_value: number;
  starts_at: string; completes_at: string; status: string;
  players: { first_name: string; last_name: string } | null;
};

function toTraining(row: TrainingRow): AcademyTraining | null {
  if (!ROLES.some((role) => role === row.role)) return null;
  return {
    id: row.id,
    role: row.role as Role,
    level: row.level_at_start,
    attributeValue: row.attribute_value,
    startsAt: row.starts_at,
    completesAt: row.completes_at,
    status: row.status === "done" ? "done" : "training",
    playerName: row.players ? `${row.players.first_name} ${row.players.last_name}` : null,
  };
}

/** Menajerin (en eski üyelik) kulübünün akademi durumu; kulübü yoksa null. */
export async function loadAcademy(): Promise<AcademyState | null> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return null;

  const { data: club, error: clubError } = await supabase.from("clubs")
    .select("id, facilities")
    .eq("manager_id", auth.user.id)
    .order("created_at")
    .order("id")
    .limit(1)
    .maybeSingle();
  if (clubError) throw new Error("Kulüp bilgisi okunamadı.", { cause: clubError });
  if (!club) return null;

  const [trainings, squad] = await Promise.all([
    supabase.from("youth_trainings")
      .select("id, role, level_at_start, attribute_value, starts_at, completes_at, status, players(first_name, last_name)")
      .eq("club_id", club.id)
      .order("starts_at", { ascending: false })
      .limit(6)
      .overrideTypes<TrainingRow[], { merge: false }>(),
    supabase.from("players").select("id", { count: "exact", head: true }).eq("club_id", club.id),
  ]);
  if (trainings.error) throw new Error("Akademi bilgisi okunamadı.", { cause: trainings.error });
  if (squad.error) throw new Error("Kadro okunamadı.", { cause: squad.error });

  const now = new Date();
  const rows = (trainings.data ?? []).map(toTraining).filter((row): row is AcademyTraining => row !== null);
  const facilities = club.facilities as Record<string, FacilityJson> | null;
  return {
    clubId: club.id,
    level: academyLevel(facilities?.youthAcademy, now),
    squadSize: squad.count ?? 0,
    serverNow: now.toISOString(),
    active: rows.find((row) => row.status === "training") ?? null,
    recent: rows.filter((row) => row.status === "done").slice(0, 5),
  };
}
