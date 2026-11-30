"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServerClient } from "../../lib/supabase/server";
import type { Intervention } from "./broadcast";

export async function submitIntervention(id: string, clubId: string, token: string, intervention: Intervention) {
  const client: SupabaseClient | null = await getSupabaseServerClient();
  if (!client) return "Sunucu bağlantısı kurulamadı.";
  const { error } = await client.rpc("submit_fixture_intervention", {
    target_fixture: id, target_club: clubId, request_token: token, intervention,
  });
  if (!error) return null;
  if (error.code === "P0001" || error.code === "42501") return error.message;
  return "Müdahale kaydedilemedi. Tekrar deneyin.";
}
