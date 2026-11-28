// Fikstür ekranının hesapları (saf, testli).
import { ROUNDS_PER_SEASON, type Fixture } from "@futballion/shared";

export type Outcome = "G" | "B" | "M";

/** Açılışta gösterilecek hafta: sıradaki hafta; sezon bittiyse son hafta. */
export function defaultRound(nextRound: number): number {
  return Math.min(Math.max(nextRound, 1), ROUNDS_PER_SEASON);
}

/** Bir haftanın maçları; kullanıcının maçı en üstte, gerisi fikstür sırasıyla. */
export function fixturesForRound(fixtures: readonly Fixture[], round: number, userClubId?: string): Fixture[] {
  const inRound = fixtures.filter((f) => f.round === round);
  const isUser = (f: Fixture) => f.homeClubId === userClubId || f.awayClubId === userClubId;
  return [...inRound.filter(isUser), ...inRound.filter((f) => !isUser(f))];
}

/** Kulübün sezondaki tüm maçları, hafta sırasıyla. */
export function clubFixtures(fixtures: readonly Fixture[], clubId: string): Fixture[] {
  return fixtures
    .filter((f) => f.homeClubId === clubId || f.awayClubId === clubId)
    .sort((a, b) => a.round - b.round);
}

/** Oynanmış maçın kulüp açısından sonucu; oynanmadıysa null. */
export function outcomeFor(fixture: Fixture, clubId: string): Outcome | null {
  if (!fixture.result) return null;
  const { homeGoals, awayGoals } = fixture.result;
  const scored = fixture.homeClubId === clubId ? homeGoals : awayGoals;
  const conceded = fixture.homeClubId === clubId ? awayGoals : homeGoals;
  return scored > conceded ? "G" : scored === conceded ? "B" : "M";
}

const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;
const MONTHS = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const WEEKDAYS = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];

/**
 * İstanbul saatiyle (sabit UTC+3): "1 Ara Sal, 21:00".
 * Not: packages/schedule'daki formatKickoffTr ile aynı; web paketine yeni bağımlılık
 * eklememek için (package.json ortak dosya) burada küçük bir kopya duruyor.
 */
export function formatKickoffTr(iso: string): string {
  const local = new Date(new Date(iso).getTime() + ISTANBUL_OFFSET_MS);
  const hh = String(local.getUTCHours()).padStart(2, "0");
  const mm = String(local.getUTCMinutes()).padStart(2, "0");
  return `${local.getUTCDate()} ${MONTHS[local.getUTCMonth()]} ${WEEKDAYS[local.getUTCDay()]}, ${hh}:${mm}`;
}
