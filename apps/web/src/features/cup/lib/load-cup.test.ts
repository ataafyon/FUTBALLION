import { expect, it, vi } from "vitest";
import { getSupabaseAdminClient } from "../../../lib/supabase/admin";
import { loadRemoteFixtures } from "../../fixtures/lib/load-remote-fixtures";
import { formatCupScore, cupLoser } from "./bracket";
import { loadCup } from "./load-cup";

vi.mock("server-only", () => ({}));
vi.mock("../../../lib/supabase/admin", () => ({ getSupabaseAdminClient: vi.fn() }));
vi.mock("../../fixtures/lib/load-remote-fixtures", () => ({ loadRemoteFixtures: vi.fn() }));

it("kupa maçlarını gerçek yuvalarına, boş turları takvim tarihine yerleştirir", async () => {
  const kickoffAt = "2026-12-10T07:00:00Z";
  const fixture = {
    id: "kupa-1", kind: "cup" as const, leagueId: "lig", season: 2, round: 1,
    kickoffAt, homeClubId: "mavi", awayClubId: "yesil", result: null, seed: 0,
  };
  vi.mocked(loadRemoteFixtures).mockResolvedValue({
    season: 2, clubs: [], rounds: [1], nextRound: 1,
    fixtures: [fixture, { ...fixture, id: "lig-11", round: 11, kind: "league", kickoffAt: "2026-12-23T07:00:00Z" }],
  });
  const ids = vi.fn().mockReturnValue({ returns: () => ({ data: [{ id: fixture.id, cup_slot: 6 }], error: null }) });
  const select = vi.fn().mockReturnValue({ in: ids });
  vi.mocked(getSupabaseAdminClient).mockReturnValue({
    from: vi.fn().mockReturnValue({ select }),
  } as unknown as ReturnType<typeof getSupabaseAdminClient>);

  const cup = await loadCup();

  expect(select).toHaveBeenCalledWith("id, cup_slot");
  expect(ids).toHaveBeenCalledWith("id", [fixture.id]);
  expect(cup?.rounds.map(({ matches }) => matches.length)).toEqual([8, 4, 2, 1]);
  expect(cup?.rounds[0].matches[6]).toEqual(fixture);
  expect(cup?.rounds[1]).toMatchObject({ kickoffAt: "2026-12-24T07:00:00.000Z", matches: [null, null, null, null] });
});

it("kulüp yoksa kupa verisi okumaz", async () => {
  vi.mocked(getSupabaseAdminClient).mockClear();
  vi.mocked(loadRemoteFixtures).mockResolvedValue(null);
  expect(await loadCup()).toBeNull();
  expect(getSupabaseAdminClient).not.toHaveBeenCalled();
});

it("skoru, uzatmayı ve penaltıları ayrı gösterir", () => {
  expect(formatCupScore(null)).toBe("–");
  expect(formatCupScore({ homeGoals: 0, awayGoals: 1 })).toBe("0–1");
  expect(formatCupScore({ homeGoals: 2, awayGoals: 1, extraTime: true })).toBe("2–1 · uzt.");
  const penalties = { homeGoals: 1, awayGoals: 1, extraTime: true, shootout: { home: 4, away: 3 } };
  expect(formatCupScore(penalties)).toBe("1–1 · uzt. · pen. 4–3");
  expect(cupLoser(penalties)).toBe("away");
});
