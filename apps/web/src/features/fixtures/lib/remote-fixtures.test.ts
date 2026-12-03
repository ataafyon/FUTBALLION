import { describe, expect, it } from "vitest";
import type { Database } from "../../../lib/supabase/database.types";
import { clubFixtures, fixturesForRound, formatKickoffTr } from "./fixtures";
import { toFixture, toRemoteSchedule } from "./remote-fixtures";

const scheduled: Database["public"]["Views"]["member_fixtures"]["Row"] = {
  id: "mac-2",
  league_id: "lig",
  season: 3,
  round: 2,
  kickoff_at: "2026-12-01T18:00:00.000Z",
  home_club_id: "yildiz",
  away_club_id: "kuzey",
  result: null,
};

const played = {
  ...scheduled,
  id: "mac-1",
  round: 1,
  result: { homeTeamId: "yildiz", awayTeamId: "kuzey", homeGoals: 0, awayGoals: 0, events: [] },
};

describe("veritabanı fikstürü", () => {
  it("satır alanlarını ve golsüz beraberliği ekran modeline aktarır", () => {
    expect(toFixture(played)).toEqual({
      id: "mac-1",
      leagueId: "lig",
      season: 3,
      round: 1,
      kickoffAt: scheduled.kickoff_at,
      homeClubId: "yildiz",
      awayClubId: "kuzey",
      seed: 0,
      result: played.result,
    });
  });

  it("haftaları sıralar ve ilk tamamlanmamış haftayı seçer", () => {
    const otherMatch = { ...scheduled, id: "mac-3", home_club_id: "ay", away_club_id: "ova" };
    const schedule = toRemoteSchedule(3, [otherMatch, scheduled, played], [], "yildiz");

    expect(schedule.rounds).toEqual([1, 2]);
    expect(schedule.nextRound).toBe(2);
    const week = fixturesForRound(schedule.fixtures, 2, "yildiz");
    expect(week.map((fixture) => fixture.id)).toEqual(["mac-2", "mac-3"]);
    expect(week[0]?.result).toBeNull();
    expect(formatKickoffTr(scheduled.kickoff_at)).toBe("1 Ara Sal, 21:00");
    expect(clubFixtures(schedule.fixtures, "yildiz").map((fixture) => fixture.id)).toEqual(["mac-1", "mac-2"]);
  });

  it("boş fikstürde veya tüm maçlar oynandığında sıradaki haftayı boş bırakır", () => {
    expect(toRemoteSchedule(3, [], [], "yildiz")).toMatchObject({ season: 3, rounds: [], nextRound: null });
    expect(toRemoteSchedule(3, [played], [], "yildiz")).toMatchObject({ rounds: [1], nextRound: null });
  });

  it("kupa maçını tarih sırasına alır ve lig haftasından ayrı tutar", () => {
    const next = { ...scheduled, kickoff_at: "2026-12-03T18:00:00.000Z" };
    const cup = { ...scheduled, id: "kupa", round: 1, kind: "cup" as const, kickoff_at: "2026-12-02T18:00:00.000Z" };
    const schedule = toRemoteSchedule(3, [played, next, cup], [], "yildiz");

    expect(schedule.nextRound).toBe(2);
    expect(fixturesForRound(schedule.fixtures, 1).map(({ id }) => id)).toEqual(["mac-1"]);
    expect(clubFixtures(schedule.fixtures, "yildiz").map(({ id }) => id)).toEqual(["mac-1", "kupa", "mac-2"]);
  });
});
