import "server-only";

import type { FacilitiesState } from "@futballion/facilities";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServerClient } from "../../../lib/supabase/server";
import { currentFacilities } from "./current";

export type RemoteFacilities = {
  facilities: FacilitiesState;
  budget: number;
  blocked: number;
  serverNowMs: number;
};

export async function loadManagedClub(supabase: NonNullable<Awaited<ReturnType<typeof getSupabaseServerClient>>>) {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return null;

  const { data, error } = await supabase.from("clubs")
    .select("id, world_id, facilities, budget")
    .eq("manager_id", auth.user.id)
    .order("created_at")
    .order("id")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Kulüp bilgisi okunamadı.", { cause: error });
  return data;
}

export async function loadRemoteFacilities(): Promise<RemoteFacilities | null> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;
  const club = await loadManagedClub(supabase);
  if (!club) return null;

  // SQL'deki blocked_bid_amount gibi, kapanış saati geçse bile sonuçlanmamış ilanlar dahil.
  const pageSize = 500;
  let blocked = 0;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await (supabase as SupabaseClient).from("auctions")
      .select("bids(club_id, amount)")
      .eq("world_id", club.world_id)
      .eq("status", "open")
      .order("id")
      .order("amount", { referencedTable: "bids", ascending: false })
      .limit(1, { referencedTable: "bids" })
      .range(offset, offset + pageSize - 1)
      .overrideTypes<{ bids: { club_id: string; amount: number }[] }[], { merge: false }>();
    if (error) throw new Error("Bloke tutar okunamadı.", { cause: error });

    for (const { bids: [top] } of data) {
      if (top?.club_id === club.id) blocked += top.amount;
    }
    if (data.length < pageSize) break;
  }
  const serverNowMs = Date.now();
  return {
    facilities: currentFacilities(club.facilities, new Date(serverNowMs)),
    budget: club.budget,
    blocked,
    serverNowMs,
  };
}
