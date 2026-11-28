import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { planWorldPopulation, writeWorldPopulation, type WorldPopulationWriter } from "./population";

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
      const { error } = await admin.from("players").insert(players.map((player) => ({
        club_id: player.clubId,
        first_name: player.firstName,
        last_name: player.lastName,
        position: player.position,
        age: player.age,
        shirt_number: player.shirtNumber,
        appearance: player.appearance,
        attributes: player.attributes,
        condition: player.condition,
        morale: player.morale,
        injury: player.injury,
        suspension_matches: player.suspensionMatches,
        yellow_cards: player.yellowCards,
        salary: player.salary,
        contract_years: player.contractYears,
      })));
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
