import "server-only";

import type { KitColors } from "@futballion/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../lib/supabase/database.types";
import { getSupabaseServerClient } from "../../../lib/supabase/server";
import type { MatchLedgerRow } from "../components/ClubFinances";
import { loadClubTrophies } from "./load-club-trophies";
import {
  buildClubDashboard, type DashboardClubRow, type DashboardFixtureRow, type DashboardPlayerRow,
} from "./dashboard";

type FinanceDatabase = {
  public: Omit<Database["public"], "Functions"> & {
    Functions: {
      recent_club_match_ledger: { Args: { p_club: string }; Returns: MatchLedgerRow[] };
    };
  };
};

/** Giriş yapmış menajerin kulüp ana sayfası verisi (#564). Kulübü yoksa null. */
export async function loadClubDashboard() {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return null;

  // Bir menajer birden fazla dünyaya katılabilir. En eski üyelik önceliklidir.
  const { data: club, error: clubError } = await supabase.from("clubs")
    .select("id, budget, kits, league_id, leagues(tier), worlds!inner(season_number)")
    .eq("manager_id", auth.user.id)
    .order("created_at")
    .order("id")
    .limit(1)
    .maybeSingle();
  if (clubError) throw new Error("Kulüp bilgisi okunamadı.", { cause: clubError });
  if (!club) return null;

  const tier = club.leagues?.tier;
  if (tier == null || !Number.isInteger(tier) || tier < 1) throw new Error("Kulübün lig bilgisi okunamadı.");

  const financeClient = supabase as unknown as SupabaseClient<FinanceDatabase>;
  const [clubs, fixtures, players, tactic, ledger, trophies] = await Promise.all([
    supabase.from("clubs").select("id, name, short_name, crest")
      .eq("league_id", club.league_id).returns<DashboardClubRow[]>(),
    supabase.from("member_fixtures")
      .select("id, round, kickoff_at, home_club_id, away_club_id, result, kind")
      .eq("league_id", club.league_id)
      .eq("season", club.worlds.season_number)
      .in("kind", ["league", "cup"])
      .returns<DashboardFixtureRow[]>(),
    supabase.from("players").select("id, first_name, last_name, shirt_number")
      .eq("club_id", club.id).returns<DashboardPlayerRow[]>(),
    supabase.from("tactics").select("formation, starting_eleven").eq("club_id", club.id).maybeSingle(),
    financeClient.rpc("recent_club_match_ledger", { p_club: club.id }),
    loadClubTrophies(supabase, club.id),
  ]);
  if (clubs.error) throw new Error("Lig kulüpleri okunamadı.", { cause: clubs.error });
  if (fixtures.error) throw new Error("Fikstür okunamadı.", { cause: fixtures.error });
  if (players.error) throw new Error("Kadro okunamadı.", { cause: players.error });
  if (tactic.error) throw new Error("Taktik okunamadı.", { cause: tactic.error });

  const kits = club.kits as { home: KitColors } | null;
  const dashboard = buildClubDashboard({
    clubId: club.id,
    kit: kits?.home ?? { primary: "#1F7A4E", secondary: "#FFFFFF" },
    tier,
    clubs: clubs.data,
    fixtures: fixtures.data,
    players: players.data,
    tactic: tactic.data,
  });
  return dashboard && { ...dashboard, serverNowMs: Date.now(), budget: club.budget, ledger: ledger.data, trophies };
}
