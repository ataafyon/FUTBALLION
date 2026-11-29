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

export { formatKickoffTr } from "@futballion/schedule";
