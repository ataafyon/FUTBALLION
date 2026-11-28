"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { validateManagerName, type NameCheck } from "./profile";
import { toRemoteProfile } from "./remote-profile";

export async function updateDisplayName(raw: string): Promise<NameCheck> {
  const check = validateManagerName(typeof raw === "string" ? raw : "");
  if (!check.ok) return check;

  const supabase = await getSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Sunucu bağlantısı hazır değil." };

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, error: "Adını değiştirmek için giriş yapmalısın." };

  const { data, error } = await supabase.from("profiles")
    .update({ display_name: check.name })
    .eq("id", user.id)
    .select("display_name")
    .maybeSingle();
  if (error || !data) return { ok: false, error: "Ad kaydedilemedi. Tekrar dene." };

  revalidatePath("/profil");
  return { ok: true, name: toRemoteProfile(data).displayName };
}
