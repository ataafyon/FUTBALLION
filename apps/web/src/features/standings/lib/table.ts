// Puan durumu tablosunun hesapları (saf, testli). Ekran sadece buradaki sonucu çizer.
import { calculateStandings } from "@futballion/league";
import { PROMOTION_RELEGATION_SPOTS, type Crest, type Fixture, type LeagueTier } from "@futballion/shared";

export type Zone = "champion" | "promotion" | "relegation" | "none";
export type FormResult = "G" | "B" | "M";

export const FORM_LENGTH = 5;

/** Demo sezon 3. Lig'de başlar (features/season). */
export const DEMO_TIER: LeagueTier = 3;

export interface TableClub {
  id: string;
  name: string;
  shortName: string;
}

export interface StandingsView {
  clubs: readonly (TableClub & { crest: Crest; isUser: boolean })[];
  table: readonly TableRow[];
  tier: LeagueTier;
  season: number;
  roundLabel: string;
}

export function formatRoundLabel(round: number, suffix = " sonu"): string {
  return round === 0 ? "Henüz maç oynanmadı" : `${round}. hafta${suffix}`;
}

export interface TableRow {
  position: number;
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  /** Son 5 maç, eskiden yeniye (en sağdaki en yeni). */
  form: FormResult[];
  zone: Zone;
}

/**
 * Sıranın bölgesi (GAME_DESIGN §6):
 * - 1. Lig'in 1.'si şampiyon; 1. Lig'den yukarı çıkış yok.
 * - Üst ligi olan ligde ilk 3 bir üst lige çıkar.
 * - Alt ligi olan ligde son 3 bir alt lige düşer; en alt ligden (tek ligde de) düşüş yok.
 */
export function zoneFor(position: number, clubCount: number, tier: LeagueTier, tierCount = 3): Zone {
  if (tier === 1 && position === 1) return "champion";
  if (tier > 1 && position <= PROMOTION_RELEGATION_SPOTS) return "promotion";
  if (tier < tierCount && position > clubCount - PROMOTION_RELEGATION_SPOTS) return "relegation";
  return "none";
}

/** Kulübün oynanmış son maçları (hafta sırasıyla), G/B/M olarak. */
export function recentForm(clubId: string, fixtures: readonly Fixture[], length = FORM_LENGTH): FormResult[] {
  const played = fixtures
    .filter((f) => f.result && (f.homeClubId === clubId || f.awayClubId === clubId))
    .sort((a, b) => a.round - b.round);
  return played.slice(-length).map((f) => {
    const { homeGoals, awayGoals } = f.result!;
    const scored = f.homeClubId === clubId ? homeGoals : awayGoals;
    const conceded = f.homeClubId === clubId ? awayGoals : homeGoals;
    return scored > conceded ? "G" : scored === conceded ? "B" : "M";
  });
}

export function buildTable(
  clubs: readonly TableClub[],
  fixtures: readonly Fixture[],
  tier: LeagueTier,
  tierCount = 3,
): TableRow[] {
  const standings = calculateStandings(clubs.map((c) => c.id), fixtures);
  return standings.map((row, index) => ({
    position: index + 1,
    clubId: row.clubId,
    played: row.played,
    won: row.won,
    drawn: row.drawn,
    lost: row.lost,
    goalsFor: row.goalsFor,
    goalsAgainst: row.goalsAgainst,
    goalDifference: row.goalsFor - row.goalsAgainst,
    points: row.points,
    form: recentForm(row.clubId, fixtures),
    zone: zoneFor(index + 1, standings.length, tier, tierCount),
  }));
}

/** Averajı işaretli yazar: "+3", "0", "-2". */
export function formatGoalDifference(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}
