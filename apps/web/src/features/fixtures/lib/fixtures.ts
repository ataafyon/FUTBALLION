// Fikstür ekranının hesapları (saf, testli).
import { ROUNDS_PER_SEASON, type Fixture } from "@futballion/shared";

import type { ScheduleFixture } from "./remote-fixtures";

export type Outcome = "G" | "B" | "M";

/** Açılışta gösterilecek hafta: sıradaki hafta; sezon bittiyse son hafta. */
export function defaultRound(nextRound: number): number {
  return Math.min(Math.max(nextRound, 1), ROUNDS_PER_SEASON);
}

/** Bir haftanın maçları; kullanıcının maçı en üstte, gerisi fikstür sırasıyla. */
export function fixturesForRound(fixtures: readonly ScheduleFixture[], round: number, userClubId?: string): ScheduleFixture[] {
  const inRound = fixtures.filter((f) => f.round === round && f.kind !== "cup");
  const isUser = (f: Fixture) => f.homeClubId === userClubId || f.awayClubId === userClubId;
  return [...inRound.filter(isUser), ...inRound.filter((f) => !isUser(f))];
}

/** Kulübün sezondaki tüm maçları, tarih sırasıyla. */
export function clubFixtures(fixtures: readonly ScheduleFixture[], clubId: string): ScheduleFixture[] {
  return fixtures
    .filter((f) => f.homeClubId === clubId || f.awayClubId === clubId)
    .sort((a, b) => Date.parse(a.kickoffAt) - Date.parse(b.kickoffAt) || a.round - b.round);
}

/** Oynanmış maçın kulüp açısından sonucu; oynanmadıysa null. */
export function outcomeFor(fixture: Fixture, clubId: string): Outcome | null {
  if (!fixture.result) return null;
  const { homeGoals, awayGoals } = fixture.result;
  const { shootout } = fixture.result;
  const scored = fixture.homeClubId === clubId ? shootout?.home ?? homeGoals : shootout?.away ?? awayGoals;
  const conceded = fixture.homeClubId === clubId ? shootout?.away ?? awayGoals : shootout?.home ?? homeGoals;
  return scored > conceded ? "G" : scored === conceded ? "B" : "M";
}

export { formatKickoffTr } from "@futballion/schedule";
