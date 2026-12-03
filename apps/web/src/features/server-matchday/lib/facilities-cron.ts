import type { SupabaseClient } from "@supabase/supabase-js";

export async function completeFacilityUpgrades(client: Pick<SupabaseClient, "rpc">) {
  try {
    const { error } = await client.rpc("complete_facility_upgrades");
    if (error) throw error;
  } catch (error) {
    console.error("Tesis inşaatları tamamlanamadı.", error);
  }
}
