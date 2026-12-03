import "server-only";

import type { Crest } from "@futballion/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { toOffer, type FriendlyState } from "./types";

type ClubRow = { id: string; name: string; manager_id: string | null; crest: Crest };
type FixtureRow = {
  id: string; kickoff_at: string; home_club_id: string; away_club_id: string;
  result: { homeGoals?: number; awayGoals?: number } | null;
};

/** Menajerin (en eski üyelik) dostluk maçı ekranı; kulübü yoksa null. */
export async function loadFriendlies(): Promise<FriendlyState | null> {
  const supabase: SupabaseClient | null = await getSupabaseServerClient();
  if (!supabase) return null;
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return null;

  const { data: club, error: clubError } = await supabase.from("clubs")
    .select("id, name, world_id")
    .eq("manager_id", auth.user.id)
    .order("created_at").order("id")
    .limit(1).maybeSingle<{ id: string; name: string; world_id: string }>();
  if (clubError) throw new Error("Kulüp bilgisi okunamadı.", { cause: clubError });
  if (!club) return null;

  const [clubs, offers, fixtures] = await Promise.all([
    supabase.from("clubs").select("id, name, manager_id, crest").eq("world_id", club.world_id).order("name")
      .overrideTypes<ClubRow[], { merge: false }>(),
    supabase.from("friendly_offers")
      .select("id, from_club, to_club, home_club, kickoff_at, status, fixture_id")
      .or(`from_club.eq.${club.id},to_club.eq.${club.id}`)
      .order("created_at", { ascending: false }).limit(30),
    supabase.from("member_fixtures")
      .select("id, kickoff_at, home_club_id, away_club_id, result")
      .eq("round", 0)
      .or(`home_club_id.eq.${club.id},away_club_id.eq.${club.id}`)
      .order("kickoff_at", { ascending: false }).limit(10)
      .overrideTypes<FixtureRow[], { merge: false }>(),
  ]);
  if (clubs.error) throw new Error("Kulüpler okunamadı.", { cause: clubs.error });
  if (offers.error) throw new Error("Dostluk teklifleri okunamadı.", { cause: offers.error });
  if (fixtures.error) throw new Error("Dostluk maçları okunamadı.", { cause: fixtures.error });

  const names = new Map(clubs.data.map(({ id, name }) => [id, name]));
  const crests = Object.fromEntries(clubs.data.map(({ id, crest }) => [id, crest]));
  const now = Date.now();
  const all = offers.data.map((row) => toOffer(row, names, now));
  return {
    club: { id: club.id, name: club.name },
    crests,
    opponents: clubs.data
      .filter(({ id, manager_id }) => manager_id !== null && manager_id !== auth.user.id && id !== club.id)
      .map(({ id, name }) => ({ id, name })),
    incoming: all.filter((offer) => offer.toClub.id === club.id),
    outgoing: all.filter((offer) => offer.fromClub.id === club.id),
    matches: fixtures.data.map((row) => ({
      id: row.id,
      kickoffAt: row.kickoff_at,
      home: names.get(row.home_club_id) ?? "Kulüp",
      away: names.get(row.away_club_id) ?? "Kulüp",
      homeCrest: crests[row.home_club_id],
      awayCrest: crests[row.away_club_id],
      score: row.result && Number.isInteger(row.result.homeGoals) && Number.isInteger(row.result.awayGoals)
        ? `${row.result.homeGoals} – ${row.result.awayGoals}` : null,
    })),
    serverNow: new Date(now).toISOString(),
  };
}
