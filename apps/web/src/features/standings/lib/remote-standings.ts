import "server-only";

import { getSupabaseServerClient } from "@/lib/supabase/server";
import { buildRemoteStandings, type RemoteClub, type RemoteFixture } from "./remote-table";

export async function loadRemoteStandings() {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  // Bir menajer birden fazla dünyaya katılabilir. En eski üyelik önceliklidir.
  const { data: club, error: clubError } = await supabase.from("clubs")
    .select("id, world_id, league_id, leagues(tier), worlds(season_number)")
    .eq("manager_id", user.id)
    .order("created_at")
    .order("id")
    .limit(1)
    .maybeSingle();
  if (clubError) throw new Error("Menajerin kulübü okunamadı.", { cause: clubError });
  if (!club) return null;

  const tier = club.leagues?.tier;
  const season = club.worlds?.season_number;
  if (!Number.isInteger(tier) || tier! < 1 || season == null) {
    throw new Error("Kulübün lig veya sezon bilgisi okunamadı.");
  }

  const [clubs, fixtures, leagues] = await Promise.all([
    supabase.from("clubs").select("id, name, short_name, crest")
      .eq("league_id", club.league_id).returns<RemoteClub[]>(),
    supabase.from("member_fixtures").select("*")
      .eq("league_id", club.league_id).eq("season", season).not("result", "is", null)
      // Dostluk maçları (round 0) puan durumuna girmez.
      .eq("kind", "league")
      .returns<RemoteFixture[]>(),
    supabase.from("leagues").select("id", { count: "exact", head: true })
      .eq("world_id", club.world_id).eq("active", true),
  ]);
  if (clubs.error || fixtures.error || leagues.error) {
    throw new Error("Puan durumu okunamadı.", { cause: clubs.error ?? fixtures.error ?? leagues.error });
  }

  return buildRemoteStandings(clubs.data, fixtures.data, club.id, tier!, season, leagues.count ?? 1);
}
