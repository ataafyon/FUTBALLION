import "server-only";

import { getSupabaseAdminClient } from "../../../lib/supabase/admin";
import { loadRemoteFixtures } from "../../fixtures/lib/load-remote-fixtures";
import { buildBracket, cupRoundDates } from "./bracket";

export async function loadCup() {
  const schedule = await loadRemoteFixtures();
  const fixtures = schedule?.fixtures.filter((fixture) => fixture.kind === "cup");
  if (!schedule || !fixtures?.length) return null;

  // Üye görünümünde doğrulanan maç kimlikleriyle yalnızca ağaç sırasını oku.
  const admin = getSupabaseAdminClient();
  const slots = await admin.from("fixtures").select("id, cup_slot").in("id", fixtures.map(({ id }) => id))
    .returns<{ id: string; cup_slot: number }[]>();
  if (slots.error) throw slots.error;

  return {
    season: schedule.season,
    clubs: new Map(schedule.clubs.map((club) => [club.id, club])),
    rounds: buildBracket(fixtures, new Map(slots.data.map((row) => [row.id, row.cup_slot])), cupRoundDates(schedule.fixtures)),
  };
}
