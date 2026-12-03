import { generateFixtures } from "@futballion/league";
import { MATCH_TIMEZONE, WORLD_FIRST_MATCH_DAYS, type Club, type Fixture, type Player } from "@futballion/shared";
import { ECONOMY_BALANCE } from "@futballion/economy";
import { generateWorldBots } from "@futballion/worldgen";

/** Bot oyuncusunun veritabanı satırı. Rol de yazılır; yoksa tetikleyici her bek/kanadı CB/CM/ST yapar. */
export function toPlayerRow(player: Player) {
  return {
    club_id: player.clubId,
    first_name: player.firstName,
    last_name: player.lastName,
    position: player.position,
    role: player.role,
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
  };
}

export interface WorldPopulationWriter {
  insertClubs(clubs: readonly Club[]): Promise<ReadonlyMap<string, string>>;
  insertPlayers(players: readonly Player[]): Promise<void>;
  insertFixtures(fixtures: readonly Fixture[]): Promise<void>;
}

export function planWorldPopulation(worldId: string, leagueIds: readonly string[], seed: number, now: Date) {
  const localDate = new Intl.DateTimeFormat("sv-SE", {
    timeZone: MATCH_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  // İlk maçlar dünya kurulduktan 2 gün sonra (İstanbul tarihiyle) oynanır.
  const firstMatchday = new Date(`${localDate}T00:00:00Z`);
  firstMatchday.setUTCDate(firstMatchday.getUTCDate() + WORLD_FIRST_MATCH_DAYS);
  const startDate = firstMatchday.toISOString().slice(0, 10);

  const { clubs, players } = generateWorldBots({ worldId, leagueIds, seed, startingBudget: ECONOMY_BALANCE.startingBudget });
  const fixtures = leagueIds.flatMap((leagueId, index) => generateFixtures({
    leagueId,
    clubIds: clubs.filter((club) => club.leagueId === leagueId).map((club) => club.id),
    season: 1,
    startDate,
    seed: seed + index,
  }));

  return { clubs, players, fixtures };
}

export async function writeWorldPopulation(
  writer: WorldPopulationWriter,
  { clubs, players, fixtures }: ReturnType<typeof planWorldPopulation>,
) {
  const ids = await writer.insertClubs(clubs);
  function clubId(id: string) {
    const storedId = ids.get(id);
    if (!storedId) throw new Error(`Kulüp kimliği bulunamadı: ${id}`);
    return storedId;
  }

  const storedPlayers = players.map((player) => ({ ...player, clubId: clubId(player.clubId) }));
  const storedFixtures = fixtures.map((fixture) => ({
    ...fixture,
    homeClubId: clubId(fixture.homeClubId),
    awayClubId: clubId(fixture.awayClubId),
  }));
  await writer.insertPlayers(storedPlayers);
  await writer.insertFixtures(storedFixtures);
}
