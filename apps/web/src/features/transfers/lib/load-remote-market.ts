import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServerClient } from "../../../lib/supabase/server";
import { toMarket, type AuctionRow, type PlayerRow } from "./market";

const playerColumns = "id, first_name, last_name, position, role, age, shirt_number, attributes";
const auctionColumns = `id, player_id, player:players(${playerColumns}), seller_club_id, start_price, ends_at, status, leading:bids(club_id, amount)`;
const pageSize = 100;

export async function loadRemoteMarket() {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return null;

  const { data: club, error: clubError } = await supabase.from("clubs")
    .select("id, world_id, budget").eq("manager_id", auth.user.id)
    .order("created_at").order("id").limit(1).maybeSingle();
  if (clubError) throw new Error("Kulüp bilgisi okunamadı.", { cause: clubError });
  if (!club) return null;

  // Transfer tabloları ortak veritabanı tiplerine henüz eklenmedi.
  const client: SupabaseClient = supabase;
  const [open, squad, recent] = await Promise.all([
    loadOpenAuctions(client, club.world_id, club.id),
    supabase.from("players").select(playerColumns).eq("club_id", club.id).order("shirt_number")
      .overrideTypes<PlayerRow[], { merge: false }>(),
    client.from("auctions").select(auctionColumns).eq("world_id", club.world_id).neq("status", "open")
      // Emekli olan oyuncunun eski ilanı geçmişte kalır ama listede gösterilmez.
      .not("player_id", "is", null)
      .order("ends_at", { ascending: false }).order("id").limit(10)
      .order("amount", { referencedTable: "leading", ascending: false }).limit(1, { referencedTable: "leading" })
      .overrideTypes<AuctionRow[], { merge: false }>(),
  ]);
  if (squad.error) throw new Error("Kadro okunamadı.", { cause: squad.error });
  if (recent.error) throw new Error("Son transferler okunamadı.", { cause: recent.error });

  return toMarket(club, [...open, ...recent.data], squad.data, Date.now());
}

async function loadOpenAuctions(client: SupabaseClient, worldId: string, clubId: string) {
  const auctions: AuctionRow[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await client.from("auctions").select(`${auctionColumns}, own:bids(amount)`)
      .eq("world_id", worldId).eq("status", "open").eq("own.club_id", clubId)
      .order("ends_at").order("id").range(offset, offset + pageSize - 1)
      .order("amount", { referencedTable: "leading", ascending: false }).limit(1, { referencedTable: "leading" })
      .order("amount", { referencedTable: "own", ascending: false }).limit(1, { referencedTable: "own" })
      .overrideTypes<AuctionRow[], { merge: false }>();
    if (page.error) throw new Error("Transfer pazarı okunamadı.", { cause: page.error });
    auctions.push(...page.data);
    if (page.data.length < pageSize) return auctions;
  }
}
