"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getManagedTacticsClub } from "../../tactics/lib/remote-session";
import { addDays, type Calendar, type Schedule, type Session } from "./calendar";

async function context() {
  const managed = await getManagedTacticsClub();
  return managed && { clubId: managed.clubId, supabase: managed.supabase as unknown as SupabaseClient };
}

export async function loadTrainingCalendar(start: string): Promise<Calendar | null> {
  const managed = await context();
  if (!managed) return null;
  const { clubId, supabase } = managed;
  const seeded = await supabase.rpc("training_calendar", { target_club: clubId, week_start: start });
  if (seeded.error) throw new Error("Antrenman takvimi açılmadı.");

  const from = `${start}T00:00:00+03:00`;
  const until = `${addDays(start, 7)}T00:00:00+03:00`;
  const [sessions, schedule, fixtures, players] = await Promise.all([
    supabase.from("training_sessions").select("id, starts_at, duration, player_ids, intensity, focus")
      .eq("club_id", clubId).gte("starts_at", from).lt("starts_at", until).order("starts_at").overrideTypes<Session[], { merge: false }>(),
    supabase.from("training_schedules").select("weekdays, start_minute, duration, player_ids, intensity, focus")
      .eq("club_id", clubId).single().overrideTypes<Schedule, { merge: false }>(),
    supabase.from("member_fixtures").select("id, kickoff_at, home_club_id, away_club_id")
      .or(`home_club_id.eq.${clubId},away_club_id.eq.${clubId}`)
      .gte("kickoff_at", from).lt("kickoff_at", until).order("kickoff_at"),
    supabase.from("players").select("id, first_name, last_name, position").eq("club_id", clubId).order("shirt_number")
      .overrideTypes<Calendar["players"], { merge: false }>(),
  ]);
  if (sessions.error || schedule.error || fixtures.error || players.error) throw new Error("Takvim bilgileri alınamadı.");
  const opponents = fixtures.data.map((match) => match.home_club_id === clubId ? match.away_club_id : match.home_club_id);
  const clubs = opponents.length ? await supabase.from("clubs").select("id, name").in("id", opponents) : null;
  if (clubs?.error) throw new Error("Fikstür bilgileri alınamadı.");
  const names = new Map(clubs?.data?.map(({ id, name }) => [id, name]));
  return {
    sessions: sessions.data, schedule: schedule.data, players: players.data,
    matches: fixtures.data.map(({ id, kickoff_at }, index) => ({ id, kickoff_at, name: names.get(opponents[index]) ?? "Maç" })),
  };
}

export async function saveTrainingCalendar(
  kind: "session" | "schedule" | "delete",
  form: FormData,
) {
  const managed = await context();
  if (!managed) return "Kulüp bulunamadı.";
  const { clubId, supabase } = managed;
  const selection = {
    target_club: clubId,
    selected: form.getAll("players"),
    session_duration: Number(form.get("duration")),
    session_intensity: form.get("intensity"),
    session_focus: form.get("focus"),
  };
  const time = String(form.get("time"));
  const [hour, minute] = time.split(":").map(Number);
  const { error } = kind === "schedule"
    ? await supabase.rpc("save_training_schedule", {
      ...selection, selected_days: form.getAll("weekdays").map(Number), start_minute: hour * 60 + minute,
    })
    : await supabase.rpc("save_training_session", {
      ...selection, target_session: form.get("session") || null,
      session_start: kind === "delete" ? null : `${form.get("day")}T${time}:00+03:00`,
      delete_session: kind === "delete",
    });
  if (!error) return null;
  return error.code === "P0001" ? error.message : "Antrenman kaydedilemedi.";
}
