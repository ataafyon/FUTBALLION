import { afterEach, expect, it, vi } from "vitest";
import { getSupabaseServerClient } from "../../lib/supabase/server";
import { loadLiveMatch } from "./load-live-match";
import { prepareMatchScript } from "./script";

vi.mock("server-only", () => ({}));
vi.mock("../../lib/supabase/admin", () => ({ getSupabaseAdminClient: vi.fn() }));
vi.mock("../../lib/supabase/server", () => ({ getSupabaseServerClient: vi.fn() }));
vi.mock("./script", () => ({ displaySeed: vi.fn(), prepareMatchScript: vi.fn() }));

const id = "6f1c2d3e-0000-4000-8000-000000000001";
const kickoffAt = "2026-12-02T12:00:00Z";
const kickoffMs = Date.parse(kickoffAt);

afterEach(() => vi.restoreAllMocks());

it.each([false, true])("erken istekte yalnızca maç bilgilerini döndürür (rapor: %s)", async (includeReport) => {
  const serverNowMs = kickoffMs - 5 * 60_000 - 1;
  vi.spyOn(Date, "now").mockReturnValue(serverNowMs);
  const fixture = { id, kickoff_at: kickoffAt, home_club_id: "ev", away_club_id: "dep", result: null };
  const fixtureQuery = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: fixture, error: null }),
  };
  const clubsQuery = {
    select: vi.fn().mockReturnThis(),
    in: vi.fn().mockResolvedValue({
      data: [{ id: "ev", name: "Poyraz SK" }, { id: "dep", name: "Lodosspor" }],
      error: null,
    }),
  };
  const from = vi.fn().mockReturnValueOnce(fixtureQuery).mockReturnValueOnce(clubsQuery);
  const rpc = vi.fn();
  vi.mocked(getSupabaseServerClient).mockResolvedValue(
    { from, rpc } as unknown as Awaited<ReturnType<typeof getSupabaseServerClient>>,
  );

  expect(await loadLiveMatch(id, includeReport)).toEqual({
    kind: "closed", homeName: "Poyraz SK", awayName: "Lodosspor", kickoffMs,
    opensAt: kickoffMs - 5 * 60_000, serverNowMs,
  });
  expect(from.mock.calls).toEqual([["member_fixtures"], ["clubs"]]);
  expect(clubsQuery.select).toHaveBeenCalledWith("id, name");
  expect(rpc).not.toHaveBeenCalled();
  expect(prepareMatchScript).not.toHaveBeenCalled();
});
