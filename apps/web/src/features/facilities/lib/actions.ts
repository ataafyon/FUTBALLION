"use server";

import { FACILITY_TYPES } from "@futballion/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { getSupabaseServerClient } from "../../../lib/supabase/server";
import { currentFacilities } from "./current";
import { loadManagedClub } from "./load-remote";

export async function readClubFacilities() {
  const supabase = await getSupabaseServerClient();
  const club = supabase ? await loadManagedClub(supabase) : null;
  return club ? currentFacilities(club.facilities, new Date()) : null;
}

export async function startFacilityUpgrade(type: string) {
  if (!FACILITY_TYPES.some((facility) => facility === type)) {
    return { ok: false, error: "Geçersiz tesis türü." } as const;
  }

  const supabase = await getSupabaseServerClient();
  const club = supabase ? await loadManagedClub(supabase) : null;
  if (!supabase || !club) return { ok: false, error: "Tesisler için bir dünyaya katıl." } as const;

  const { error } = await (supabase as SupabaseClient)
    .rpc("start_facility_upgrade", { p_club: club.id, p_type: type });
  if (error) return { ok: false, error: error.message } as const;

  revalidatePath("/tesisler");
  return { ok: true } as const;
}
