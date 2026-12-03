import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../lib/supabase/database.types";

export type ClubTrophy = { id: string; season: number; tier: number };

type TrophyDatabase = {
  public: {
    Tables: {
      club_trophies: {
        Row: ClubTrophy & { club_id: string; world_id: string; league_id: string; kind: "cup"; created_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
  };
};

export async function loadClubTrophies(supabase: SupabaseClient<Database>, clubId: string): Promise<ClubTrophy[]> {
  const client = supabase as unknown as SupabaseClient<TrophyDatabase>;
  const { data, error } = await client.from("club_trophies")
    .select("id, season, tier")
    .eq("club_id", clubId)
    .eq("kind", "cup")
    .order("season", { ascending: false })
    .order("tier")
    .order("id");
  if (error) throw new Error("Kupalar okunamadı.", { cause: error });
  return data ?? [];
}
