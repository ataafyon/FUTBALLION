import { createHash } from "node:crypto";
import { nextSeasonStartDate, planNextSeasonFixtures, type ClubLeague } from "@futballion/league";
import { CLUBS_PER_LEAGUE, ROUNDS_PER_SEASON } from "@futballion/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { planBotRefill, type SquadMember } from "./bot-refill";

const MATCHES_PER_LEAGUE = (CLUBS_PER_LEAGUE / 2) * ROUNDS_PER_SEASON;
/** Son maçın canlı yayını bitmeden sezon numarası değişmesin. */
const AFTER_LAST_KICKOFF_MS = 3 * 60 * 60 * 1000;

export interface SeasonStore {
  worlds(): Promise<{ id: string; season: number }[]>;
  activeLeagueIds(worldId: string): Promise<string[]>;
  leagueMatches(leagueIds: readonly string[], season: number): Promise<{ total: number; played: number; lastKickoff: Date | null }>;
  nextSeasonLeagues(worldId: string, season: number): Promise<ClubLeague[]>;
  startNextSeason(worldId: string, season: number, fixtures: unknown[]): Promise<void>;
  /** Sezonun kupa kurasını çeker (ilk tur saati gelmeden, bir kez). */
  ensureCups(worldId: string): Promise<void>;
  /** Emeklilikten sonra 18'in altına düşen bot kadrolarını tamamlar. */
  refillBotSquads(worldId: string, season: number): Promise<void>;
}

export function seasonSeed(worldId: string, season: number) {
  return createHash("sha256").update(`${worldId}:sezon:${season}`).digest().readUInt32BE();
}

/**
 * Tüm açık liglerin sezonu bittiyse yeni sezonu başlatır: düşme/çıkma, sezon arasında
 * eklenen liglerin açılması ve yeni fikstür veritabanında tek işlemde yazılır.
 */
export async function runSeasonRollover(store: SeasonStore, now: Date): Promise<number> {
  let started = 0;
  for (const world of await store.worlds()) {
    await store.ensureCups(world.id).catch((error: unknown) => console.error("Kupa kurası çekilemedi.", world.id, error));
    try {
      const leagueIds = await store.activeLeagueIds(world.id);
      if (leagueIds.length === 0) continue;
      const matches = await store.leagueMatches(leagueIds, world.season);
      if (matches.total !== leagueIds.length * MATCHES_PER_LEAGUE || matches.played !== matches.total) continue;
      if (!matches.lastKickoff || now.getTime() < matches.lastKickoff.getTime() + AFTER_LAST_KICKOFF_MS) continue;

      const season = world.season + 1;
      const fixtures = planNextSeasonFixtures({
        clubLeagues: await store.nextSeasonLeagues(world.id, world.season),
        season,
        startDate: nextSeasonStartDate(matches.lastKickoff),
        seed: seasonSeed(world.id, season),
      });
      await store.startNextSeason(world.id, world.season, fixtures.map((fixture) => ({
        league_id: fixture.leagueId,
        round: fixture.round,
        kickoff_at: fixture.kickoffAt,
        home_club_id: fixture.homeClubId,
        away_club_id: fixture.awayClubId,
      })));
      started++;
      await store.refillBotSquads(world.id, season).catch((error: unknown) =>
        console.error("Bot kadroları tamamlanamadı.", world.id, error));
      await store.ensureCups(world.id).catch((error: unknown) => console.error("Kupa kurası çekilemedi.", world.id, error));
    } catch (error) {
      console.error("Yeni sezon başlatılamadı.", world.id, error);
    }
  }
  return started;
}

export function createSeasonStore(client: SupabaseClient): SeasonStore {
  return {
    async worlds() {
      const { data, error } = await client.from("worlds").select("id, season_number");
      if (error) throw error;
      return (data as { id: string; season_number: number }[]).map(({ id, season_number }) => ({ id, season: season_number }));
    },
    async activeLeagueIds(worldId) {
      const { data, error } = await client.from("leagues").select("id").eq("world_id", worldId).eq("active", true);
      if (error) throw error;
      return (data as { id: string }[]).map(({ id }) => id);
    },
    async leagueMatches(leagueIds, season) {
      const base = () => client.from("fixtures").select("id", { count: "exact", head: true })
        .in("league_id", leagueIds).eq("season", season).eq("kind", "league");
      const [total, played, last] = await Promise.all([
        base(),
        base().not("result", "is", null),
        client.from("fixtures").select("kickoff_at").in("league_id", leagueIds).eq("season", season)
          .eq("kind", "league").order("kickoff_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (total.error || played.error || last.error) throw total.error ?? played.error ?? last.error;
      const kickoff = (last.data as { kickoff_at: string } | null)?.kickoff_at;
      return { total: total.count ?? 0, played: played.count ?? 0, lastKickoff: kickoff ? new Date(kickoff) : null };
    },
    async nextSeasonLeagues(worldId, season) {
      const { data, error } = await client.rpc("next_season_leagues", { p_world: worldId, p_season: season });
      if (error) throw error;
      return (data as { club_id: string; league_id: string }[]).map(({ club_id, league_id }) => ({ clubId: club_id, leagueId: league_id }));
    },
    async refillBotSquads(worldId, season) {
      const { data, error } = await client.from("clubs").select("id, players(position, shirt_number)")
        .eq("world_id", worldId).is("manager_id", null);
      if (error) throw error;
      const rows = (data as { id: string; players: SquadMember[] }[])
        .flatMap(({ id, players }) => planBotRefill(id, season, players));
      if (rows.length) {
        const { error: insertError } = await client.from("players").insert(rows);
        if (insertError) throw insertError;
      }
    },
    async ensureCups(worldId) {
      const { error } = await client.rpc("ensure_season_cups", { p_world: worldId });
      if (error) throw error;
    },
    async startNextSeason(worldId, season, fixtures) {
      const { error } = await client.rpc("start_next_season", { p_world: worldId, p_season: season, p_fixtures: fixtures });
      if (error) throw error;
    },
  };
}
