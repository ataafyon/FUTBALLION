import { createHash } from "node:crypto";
import { botListings } from "@futballion/bot-manager";
import { createRng } from "@futballion/engine";
import type { Player } from "@futballion/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toTacticPlayer } from "../../tactics/lib/remote-tactic";

export function selectBotListings(
  world: string, day: string, squads: readonly { id: string; players: Player[] }[], open: ReadonlySet<string>,
) {
  const seed = createHash("sha256").update(`${world}:${day}`).digest().readUInt32BE();
  const random = createRng(seed);
  return [...squads].sort((a, b) => a.id.localeCompare(b.id))
    .map((club) => ({ club, priority: random(), seed: Math.floor(random() * 2 ** 32) }))
    .sort((a, b) => a.priority - b.priority)
    .flatMap(({ club, seed }) => botListings(club,
      club.players.filter(({ id }) => !open.has(id)).sort((a, b) => a.id.localeCompare(b.id)), seed))
    .slice(0, 3)
    .map(({ playerId, startPrice }) => ({ player_id: playerId, start_price: startPrice }));
}

export async function runTransferCron(client: SupabaseClient) {
  try {
    const { error } = await client.rpc("settle_auctions");
    if (error) throw error;
  } catch (error) {
    console.error("Transferler sonuçlandırılamadı.", error);
  }

  try {
    const { data: worlds, error } = await client.rpc("pending_bot_listing_worlds")
      .select("world_id, listing_day")
      .overrideTypes<{ world_id: string; listing_day: string }[], { merge: false }>();
    if (error) throw error;
    if (!Array.isArray(worlds)) throw new Error("Bot ilanı için dünya listesi geçersiz.");
    for (const { world_id, listing_day } of worlds) {
      try {
        const [clubs, open] = await Promise.all([
          client.from("clubs").select("id, players(*)").eq("world_id", world_id).is("manager_id", null)
            .overrideTypes<{ id: string; players: Parameters<typeof toTacticPlayer>[0][] }[], { merge: false }>(),
          client.from("auctions").select("player_id").eq("world_id", world_id).eq("status", "open"),
        ]);
        if (clubs.error) throw clubs.error;
        if (open.error) throw open.error;
        const listings = selectBotListings(world_id, listing_day,
          clubs.data.map(({ id, players }) => ({ id, players: players.map(toTacticPlayer) })),
          new Set(open.data.map(({ player_id }) => player_id)));
        const { error } = await client.rpc("publish_bot_listings", {
          p_world: world_id, p_day: listing_day, p_listings: listings,
        });
        if (error) throw error;
      } catch (error) {
        console.error("Dünyanın bot ilanları yayımlanamadı.", world_id, error);
      }
    }
  } catch (error) {
    console.error("Bot ilanı bekleyen dünyalar okunamadı.", error);
  }
}
