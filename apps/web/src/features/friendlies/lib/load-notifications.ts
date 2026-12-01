import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { toOffer, type FriendlyOffer } from "./types";

export type GameNotification = {
  id: string;
  kind: "friendly_offer" | "friendly_accepted" | "friendly_declined";
  createdAt: string;
  unread: boolean;
  offer: FriendlyOffer;
};

/** Oyun içi bildirimler (son 15); tablo yoksa veya oturum yoksa boş. */
export async function loadNotifications(): Promise<{ unread: number; items: GameNotification[] } | null> {
  const supabase: SupabaseClient | null = await getSupabaseServerClient();
  if (!supabase) return null;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;

  const { data: rows, error } = await supabase.from("notifications")
    .select("id, kind, payload, created_at, read_at")
    .order("created_at", { ascending: false }).limit(15)
    .overrideTypes<{ id: string; kind: string; payload: { offer_id?: string }; created_at: string; read_at: string | null }[], { merge: false }>();
  if (error) return null; // migration uygulanmadıysa zil gizli kalır

  const offerIds = [...new Set(rows.flatMap(({ payload }) => payload.offer_id ? [payload.offer_id] : []))];
  const { data: offers, error: offersError } = offerIds.length
    ? await supabase.from("friendly_offers")
      .select("id, from_club, to_club, home_club, kickoff_at, status, fixture_id").in("id", offerIds)
    : { data: [], error: null };
  if (offersError) return null;
  const clubIds = [...new Set(offers.flatMap((offer) => [offer.from_club as string, offer.to_club as string]))];
  const { data: clubs } = clubIds.length
    ? await supabase.from("clubs").select("id, name").in("id", clubIds)
    : { data: [] as { id: string; name: string }[] };
  const names = new Map((clubs ?? []).map(({ id, name }) => [id as string, name as string]));

  const now = Date.now();
  const byId = new Map(offers.map((row) => [row.id as string, toOffer(row, names, now)]));
  const items = rows.flatMap((row): GameNotification[] => {
    const offer = row.payload.offer_id ? byId.get(row.payload.offer_id) : undefined;
    if (!offer || !["friendly_offer", "friendly_accepted", "friendly_declined"].includes(row.kind)) return [];
    return [{ id: row.id, kind: row.kind as GameNotification["kind"], createdAt: row.created_at, unread: row.read_at === null, offer }];
  });
  return { unread: items.filter((item) => item.unread).length, items };
}
