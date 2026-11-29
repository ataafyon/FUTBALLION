import { defaultRoleForPosition, POSITIONS, type Player } from "@futballion/shared";
import type { Database } from "../../../lib/supabase/database.types";

type PlayerRow = Database["public"]["Tables"]["players"]["Row"];

export function toSquadPlayer(row: PlayerRow): Player {
  const position = POSITIONS.find((position) => position === row.position);
  if (!position) throw new Error("Oyuncunun mevkisi geçersiz.");

  return {
    id: row.id,
    clubId: row.club_id,
    firstName: row.first_name,
    lastName: row.last_name,
    position,
    role: defaultRoleForPosition(position),
    age: row.age,
    shirtNumber: row.shirt_number,
    appearance: row.appearance,
    attributes: row.attributes,
    condition: row.condition,
    morale: row.morale,
    injury: row.injury,
    suspensionMatches: row.suspension_matches,
    yellowCards: row.yellow_cards,
    salary: row.salary,
    contractYears: row.contract_years,
  };
}
