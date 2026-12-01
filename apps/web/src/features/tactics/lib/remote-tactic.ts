import { isAvailable } from "@futballion/bot-manager";
import { defaultRoleForPosition, POSITIONS, ROLES, roleLine, type Player, type Tactic } from "@futballion/shared";
import type { Database } from "../../../lib/supabase/database.types";
import { validateTactic } from "./lineup";

type Tables = Database["public"]["Tables"];
type TacticRow = Omit<Tables["tactics"]["Row"], "updated_at"> & { substitution_plan?: unknown };

export function toTactic(row: TacticRow, clubId: string, players: readonly Player[]): Tactic | null {
  const tactic = {
    clubId: row.club_id,
    formation: row.formation,
    startingEleven: row.starting_eleven,
    substitutes: row.substitutes,
    instructions: row.instructions,
    ...(row.substitution_plan !== undefined && { substitutionPlan: row.substitution_plan }),
  };
  return validateTactic(tactic, clubId, players) ? tactic : null;
}

export function validateRemoteTactic(value: unknown, clubId: string, players: readonly Player[]) {
  if (!validateTactic(value, clubId, players)) {
    return { error: "Dizilişi ve oyuncu seçimlerini kontrol et. Kaleci sadece ilk yere konabilir." } as const;
  }
  if (value.startingEleven.filter(Boolean).length !== 11) {
    return { error: "İlk 11'de tam 11 oyuncu olmalı." } as const;
  }
  const selected = new Set([...value.startingEleven, ...value.substitutes]);
  if (players.some((player) => selected.has(player.id) && !isAvailable(player))) {
    return { error: "Sakat veya cezalı oyuncular taktiğe eklenemez." } as const;
  }
  return { tactic: value } as const;
}

export function toTacticPlayer(row: Tables["players"]["Row"] & { role?: unknown; condition_updated_at?: string }): Player {
  const position = POSITIONS.find((position) => position === row.position);
  if (!position) throw new Error("Oyuncu mevkisi geçersiz.");

  const role = ROLES.find((role) => role === row.role && roleLine(role) === position);
  return {
    id: row.id, clubId: row.club_id, firstName: row.first_name, lastName: row.last_name,
    position, role: role ?? defaultRoleForPosition(position), age: row.age, shirtNumber: row.shirt_number,
    appearance: row.appearance, attributes: row.attributes, condition: row.condition,
    ...(row.condition_updated_at && { conditionUpdatedAt: row.condition_updated_at }),
    morale: row.morale, injury: row.injury, suspensionMatches: row.suspension_matches,
    yellowCards: row.yellow_cards, salary: row.salary, contractYears: row.contract_years,
  };
}
