import { generateYouthProfile } from "@futballion/worldgen";
import { defaultRoleForPosition, PLAYER_MIN_AGE, SQUAD_MIN_IN_SEASON, STARTING_ATTRIBUTES, type Position } from "@futballion/shared";

/** 18 kişilik kadroda hedef mevki dağılımı; eksik en çok olan mevkiden başlanır. */
const TARGET: Record<Position, number> = { GK: 2, DF: 6, MF: 6, FW: 4 };
const ORDER: readonly Position[] = ["GK", "DF", "MF", "FW"];

export interface SquadMember {
  position: Position;
  shirt_number: number;
}

/**
 * Emeklilikten sonra 18 oyuncunun altına düşen bot kulübü, 17 yaşında ve başlangıç özellikleriyle
 * (hepsi 50) gençlerle 18'e tamamlanır. İnsan menajerlerin kadrosuna dokunulmaz.
 * Aynı kulüp ve sezon için her zaman aynı oyuncular üretilir.
 */
export function planBotRefill(clubId: string, season: number, squad: readonly SquadMember[]) {
  const counts = Object.fromEntries(ORDER.map((position) => [position, squad.filter((p) => p.position === position).length])) as Record<Position, number>;
  const used = new Set(squad.map(({ shirt_number }) => shirt_number));
  const rows = [];
  for (let index = 0; squad.length + rows.length < SQUAD_MIN_IN_SEASON; index++) {
    // Önce kaleci (en az 2), sonra hedefe göre en eksik mevki.
    const position = counts.GK < TARGET.GK ? "GK"
      : [...ORDER].sort((a, b) => (TARGET[b] - counts[b]) - (TARGET[a] - counts[a]))[0]!;
    counts[position]++;
    let shirt = 1;
    while (used.has(shirt)) shirt++;
    used.add(shirt);
    const profile = generateYouthProfile(`bot:${clubId}:${season}:${index}`);
    rows.push({
      club_id: clubId,
      first_name: profile.first_name,
      last_name: profile.last_name,
      appearance: profile.appearance,
      position,
      role: defaultRoleForPosition(position),
      age: PLAYER_MIN_AGE,
      shirt_number: shirt,
      attributes: { ...STARTING_ATTRIBUTES },
    });
  }
  return rows;
}
