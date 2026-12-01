"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { ActionResult } from "./types";

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

async function client(): Promise<SupabaseClient | null> {
  return getSupabaseServerClient();
}

function failure(error: { code?: string; message: string }, fallback: string): ActionResult {
  const known = error.code === "P0001" || error.code === "42501";
  return { ok: false, error: known ? error.message : fallback };
}

function validKickoff(iso: string) {
  return typeof iso === "string" && Number.isFinite(Date.parse(iso));
}

/** Seçilen gün/saat için çakışma bilgisi; boşsa null (kurallar sunucudaki check_friendly_slot'ta). */
export async function checkFriendlySlot(toClub: string, kickoffIso: string): Promise<string | null> {
  if (!UUID.test(toClub) || !validKickoff(kickoffIso)) return "Rakip ve maç saati seçin.";
  const supabase = await client();
  if (!supabase) return "Sunucu bağlantısı kurulamadı.";
  const { data, error } = await supabase.rpc("check_friendly_slot", { p_to_club: toClub, p_kickoff: kickoffIso });
  if (error) return "Uygunluk kontrol edilemedi.";
  return typeof data === "string" ? data : null;
}

export async function proposeFriendly(toClub: string, kickoffIso: string, homeIsMe: boolean): Promise<ActionResult> {
  if (!UUID.test(toClub) || !validKickoff(kickoffIso)) return { ok: false, error: "Rakip ve maç saati seçin." };
  const supabase = await client();
  if (!supabase) return { ok: false, error: "Sunucu bağlantısı kurulamadı." };
  const { error } = await supabase.rpc("propose_friendly", {
    p_to_club: toClub, p_kickoff: kickoffIso, p_home_is_me: homeIsMe === true,
  });
  if (error) return failure(error, "Teklif gönderilemedi. Tekrar deneyin.");
  revalidatePath("/dostluk");
  return { ok: true };
}

export async function respondFriendly(offerId: string, accept: boolean): Promise<ActionResult> {
  if (!UUID.test(offerId)) return { ok: false, error: "Teklif bulunamadı." };
  const supabase = await client();
  if (!supabase) return { ok: false, error: "Sunucu bağlantısı kurulamadı." };
  const { error } = await supabase.rpc("respond_friendly", { p_offer: offerId, p_accept: accept === true });
  if (error) return failure(error, "Cevap kaydedilemedi. Tekrar deneyin.");
  revalidatePath("/dostluk");
  return { ok: true };
}

export async function withdrawFriendly(offerId: string): Promise<ActionResult> {
  if (!UUID.test(offerId)) return { ok: false, error: "Teklif bulunamadı." };
  const supabase = await client();
  if (!supabase) return { ok: false, error: "Sunucu bağlantısı kurulamadı." };
  const { error } = await supabase.rpc("withdraw_friendly", { p_offer: offerId });
  if (error) return failure(error, "Teklif geri çekilemedi. Tekrar deneyin.");
  revalidatePath("/dostluk");
  return { ok: true };
}

export async function markNotificationsRead(): Promise<void> {
  const supabase = await client();
  await supabase?.rpc("mark_notifications_read");
}
