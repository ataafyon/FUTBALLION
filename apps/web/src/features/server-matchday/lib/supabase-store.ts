import "server-only";

import type { SegmentIntervention } from "@futballion/engine";
import { type Club, type Tactic } from "@futballion/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { currentFacilities } from "../../facilities/lib/current";
import { runCompletedTraining, runLegacyTraining } from "../../server-training/lib/run";
import { toTacticPlayer } from "../../tactics/lib/remote-tactic";
import type { Checkpoint, MatchdayStore } from "./run";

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
  two_halves?: boolean;
  previous: Checkpoint | null;
  home_change: SegmentIntervention | null;
  away_change: SegmentIntervention | null;
};

export function createMatchdayStore(client: SupabaseClient): MatchdayStore {
  let usesSessions = true;
  return {
    async nextDue(now, fixtureId) {
      const { data, error } = await client.rpc("next_due_matchday_segment", { cutoff: now, ...(fixtureId && { target_fixture: fixtureId }) })
        .maybeSingle()
        .overrideTypes<DueFixtureRow, { merge: false }>();
      if (fixtureId && error?.code === "PGRST202") return null;
      if (error) throw error;
      if (!data) return null;
      // Kupa turları 1–4. haftalarla çakışır; maç türü yalnızca o haftalarda okunur.
      let knockout = false;
      if (data.round >= 1 && data.round <= 4) {
        const kind = await client.from("fixtures").select("kind").eq("id", data.id).single();
        if (kind.error) throw kind.error;
        knockout = (kind.data as { kind: string }).kind === "cup";
      }
      return {
        id: data.id, leagueId: data.league_id, season: data.season, round: data.round,
        kickoffAt: data.kickoff_at, homeClubId: data.home_club_id, awayClubId: data.away_club_id,
        seed: data.seed, result: data.result,
        twoHalves: data.two_halves,
        previous: data.previous ?? undefined,
        homeChange: data.home_change ?? undefined,
        awayChange: data.away_change ?? undefined,
        // Dostluk maçları fikstürde 0. haftadır (#474).
        friendly: data.round === 0,
        knockout,
      };
    },
    async train(cutoff) {
      usesSessions = await runCompletedTraining(client, cutoff);
    },
    async lockTraining(fixture) {
      if (!usesSessions) {
        await runLegacyTraining(client, fixture);
        return undefined;
      }
      const { data, error } = await client.rpc("lock_fixture_training", { target_fixture: fixture.id });
      if (error) throw error;
      return data as Record<string, string>;
    },
    async loadClub(id) {
      const [club, squad, tactics] = await Promise.all([
        client.from("clubs").select("id, name, manager_id, facilities").eq("id", id).single(),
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
      const facilities = currentFacilities(club.data.facilities as Partial<Club["facilities"]> | null, new Date());
      const facilityLevels = {
        physioClinic: facilities.physioClinic.level,
        fitnessCenter: facilities.fitnessCenter.level,
      };
      const soldPlayerIds = new Set<string>();
      if (tactic) {
        const owned = new Set(players.map((player) => player.id));
        const missing = [...tactic.startingEleven, ...tactic.substitutes].filter((id) => id && !owned.has(id));
        if (missing.length) {
          // Kadrodan ayrılan oyuncu (satılan veya emekli olan) maçta yerine yedekle değiştirilir.
          const [sales, retired] = await Promise.all([
            client.from("auctions").select("player_id")
              .eq("seller_club_id", id).eq("status", "sold").in("player_id", missing),
            client.from("retired_players").select("player_id").eq("club_id", id).in("player_id", missing),
          ]);
          if (sales.error) throw sales.error;
          if (retired.error && retired.error.code !== "42P01") throw retired.error;
          for (const { player_id } of [...sales.data, ...(retired.data ?? [])]) soldPlayerIds.add(player_id);
        }
      }
      return { id, name: club.data.name, isBot: club.data.manager_id === null, players, tactic, facilityLevels, soldPlayerIds };
    },
    async saveSegment(id, segment, state, events, broadcast) {
      const { data, error } = await client.rpc("save_matchday_segment", {
        target_fixture: id, target_segment: segment, segment_state: state, segment_events: events,
        ...(broadcast && { broadcast }),
      });
      if (error) throw error;
      return data === true;
    },
    async secondHalfStarted(id) {
      const { data, error } = await client.from("fixture_segments").select("duration_ms")
        .eq("fixture_id", id).eq("segment", 2).maybeSingle();
      if (error?.code === "42703") return false;
      if (error) throw error;
      return data !== null;
    },
    async saveMatch(id, result, players) {
      const { data, error } = await client.rpc("finish_segmented_matchday", {
        target_fixture: id, match_result: result,
        player_states: players.map((player) => ({
          id: player.id, condition: player.conditionUpdatedAt ? player.condition : Math.round(player.condition),
          condition_change: player.conditionUpdatedAt ? player.conditionChange : Math.round(player.conditionChange),
          previous_condition_updated_at: player.conditionUpdatedAt, injury: player.injury,
          suspension_matches: player.suspensionMatches, yellow_cards: player.yellowCards,
        })),
      });
      if (error) throw error;
      return data === true;
    },
  };
}
