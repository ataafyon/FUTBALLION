import { defaultRoleForPosition, roleLine, STARTING_ATTRIBUTES, type Player, type Position } from "@futballion/shared";
import type { PlayerDraft } from "./types";

type LegacyPlayerDraft = Omit<PlayerDraft, "role"> & { position: Position; role?: undefined };

/**
 * Sihirbazdaki taslak oyuncuları tam oyuncu modeline çevirir.
 * Herkes eşit başlar: tüm özellikler 50, kondisyon 100. (GAME_DESIGN §2)
 * Veritabanı (#3) gelince sunucu da aynı fonksiyonu kullanacak.
 */
export function draftToPlayers(players: readonly (PlayerDraft | LegacyPlayerDraft)[], clubId: string): Player[] {
  return players.map((p, i) => {
    const role = p.role ?? defaultRoleForPosition(p.position);
    return {
      id: `${clubId}-p${i + 1}`,
      clubId,
      firstName: p.firstName.trim(),
      lastName: p.lastName.trim(),
      position: roleLine(role),
      role,
      age: p.age,
      shirtNumber: p.shirtNumber,
      appearance: { ...p.appearance },
      attributes: { ...STARTING_ATTRIBUTES },
      condition: 100,
      morale: 70,
      injury: null,
      suspensionMatches: 0,
      yellowCards: 0,
      // Finans kuralları netleşene kadar geçici değerler.
      salary: 0,
      contractYears: 3,
    };
  });
}
