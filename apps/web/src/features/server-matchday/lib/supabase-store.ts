import "server-only";

import { type Fixture, type Tactic } from "@futballion/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { runMatchdayTraining } from "../../server-training/lib/run";
import { toTacticPlayer } from "../../tactics/lib/remote-tactic";
import type { MatchdayStore } from "./run";

type DueFixtureRow = {
  id: string;
  league_id: string;
  season: number;
  round: number;
  kickoff_at: string;
  home_club_id: string;
  away_club_id: string;
  seed: number;
  result: null;
};

export function createMatchdayStore(client: SupabaseClient): MatchdayStore {
  return {
    async nextDue(now) {
      const { data, error } = await client.rpc("next_due_matchday_fixture", { cutoff: now })
        .maybeSingle()
        .overrideTypes<DueFixtureRow, { merge: false }>();
      if (error) throw error;
      if (!data) return null;
      const fixture: Fixture = {
        id: data.id, leagueId: data.league_id, season: data.season, round: data.round,
        kickoffAt: data.kickoff_at, homeClubId: data.home_club_id, awayClubId: data.away_club_id,
        seed: data.seed, result: data.result,
      };
      return fixture;
    },
    async train(fixture) {
      await runMatchdayTraining(client, fixture);
    },
    async loadClub(id) {
      const [club, squad, tactics] = await Promise.all([
        client.from("clubs").select("id, name, manager_id").eq("id", id).single(),
        client.from("players").select("*").eq("club_id", id).order("id"),
        client.from("tactics").select("*")
          .eq("club_id", id).maybeSingle(),
      ]);
      if (club.error) throw club.error;
      if (squad.error) throw squad.error;
      if (tactics.error) throw tactics.error;
      const players = squad.data.map(toTacticPlayer);
      const saved = tactics.data;
      const tactic: Tactic | undefined = saved ? {
        clubId: id, formation: saved.formation, instructions: saved.instructions,
        startingEleven: saved.starting_eleven, substitutes: saved.substitutes,
        ...(saved.substitution_plan !== undefined && { substitutionPlan: saved.substitution_plan }),
      } : undefined;
      return { id, name: club.data.name, isBot: club.data.manager_id === null, players, tactic };
    },
    async saveMatch(id, result, players) {
      const { data, error } = await client.rpc("save_matchday_result", {
        fixture_id: id, match_result: result,
        player_states: players.map((player) => ({
          id: player.id, condition: player.condition, injury: player.injury,
          suspension_matches: player.suspensionMatches, yellow_cards: player.yellowCards,
        })),
      });
      if (error) throw error;
      return data === true;
    },
  };
}
