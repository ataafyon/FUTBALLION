import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { ECONOMY_BALANCE } from "@futballion/economy";
import { generateWorldBots } from "@futballion/worldgen";
import { planWorldPopulation, toPlayerRow, writeWorldPopulation, type WorldPopulationWriter } from "./population";

function createWriter(admin: ReturnType<typeof getSupabaseAdminClient>): WorldPopulationWriter {
  return {
    async insertClubs(clubs) {
      const { data, error } = await admin.from("clubs").insert(clubs.map((club) => ({
        world_id: club.worldId,
        league_id: club.leagueId,
        name: club.name,
        short_name: club.shortName,
        crest: club.crest,
        kits: club.kits,
        manager_id: club.managerId,
        budget: club.budget,
        facilities: club.facilities,
      }))).select("id, name").returns<{ id: string; name: string }[]>();
      if (error) throw error;

      const idsByName = new Map(data.map(({ id, name }) => [name, id]));
      return new Map(clubs.flatMap(({ id, name }) => {
        const storedId = idsByName.get(name);
        return storedId ? [[id, storedId] as const] : [];
      }));
    },
    async insertPlayers(players) {
      const { error } = await admin.from("players").insert(players.map(toPlayerRow));
      if (error) throw error;
    },
    async insertFixtures(fixtures) {
      const { error } = await admin.from("fixtures").insert(fixtures.map((fixture) => ({
        league_id: fixture.leagueId,
        season: fixture.season,
        round: fixture.round,
        kickoff_at: fixture.kickoffAt,
        home_club_id: fixture.homeClubId,
        away_club_id: fixture.awayClubId,
        seed: fixture.seed,
        result: fixture.result,
      })));
      if (error) throw error;
    },
  };
}

export async function populateWorld(worldId: string, leagueIds: readonly string[], seed: number) {
  const writer = createWriter(getSupabaseAdminClient());
  await writeWorldPopulation(writer, planWorldPopulation(worldId, leagueIds, seed, new Date()));
}

/** Sonradan eklenen alt ligi 16 bot kulüple doldurur. Fikstürü sezon geçişi kurar. */
export async function populateLeague(worldId: string, leagueId: string) {
  const admin = getSupabaseAdminClient();
  const [clubs, waitlist] = await Promise.all([
    admin.from("clubs").select("name").eq("world_id", worldId).returns<{ name: string }[]>(),
    admin.from("world_waitlist" as never).select("draft").eq("world_id", worldId)
      .returns<{ draft: { name?: string } }[]>(),
  ]);
  if (clubs.error) throw clubs.error;
  if (waitlist.error) throw waitlist.error;
  const usedNames = [
    ...clubs.data.map(({ name }) => name),
    ...waitlist.data.flatMap(({ draft }) => (typeof draft.name === "string" ? [draft.name] : [])),
  ];
  const bots = generateWorldBots({
    worldId, leagueIds: [leagueId], seed: Number.parseInt(leagueId.slice(0, 8), 16),
    startingBudget: ECONOMY_BALANCE.startingBudget, usedNames, idPrefix: leagueId,
  });
  await writeWorldPopulation(createWriter(admin), { ...bots, fixtures: [] });
}

/** Doldurulamayan alt ligi kulüpleriyle birlikte siler. */
export async function removeLeague(leagueId: string) {
  const admin = getSupabaseAdminClient();
  const { error: clubError } = await admin.from("clubs").delete().eq("league_id", leagueId);
  if (clubError) throw clubError;
  const { error } = await admin.from("leagues").delete().eq("id", leagueId).eq("active", false);
  if (error) throw error;
}
