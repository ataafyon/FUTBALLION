import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { getSupabaseServerClient } from "../../../../lib/supabase/server";
import LiveMatchPage from "./page";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (href: string) => { throw new Error(href); },
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("../../../../lib/supabase/server", () => ({ getSupabaseServerClient: vi.fn() }));
vi.mock("../../../../features/live-match/LiveMatch", () => ({ LiveMatch: () => "Örnek maç" }));
vi.mock("../sample-script", () => ({ sampleMatchScript: vi.fn() }));

const kickoff = "2026-12-01T12:00:00Z";
const live = { id: "mac-1", kickoff_at: kickoff, home_club_id: "mavi", away_club_id: "rakip" };
const upcoming = { ...live, id: "siradaki", kickoff_at: "2026-12-02T12:00:00Z" };

function useDatabase(fixtures: (typeof live)[], hasClub = true, signedIn = true) {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(kickoff));
  const clubQuery = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({
      data: hasClub ? { id: "mavi", league_id: "lig", worlds: { season_number: 2 } } : null,
      error: null,
    }),
  };
  const fixtureQuery = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
  };
  fixtureQuery.order.mockImplementationOnce(() => fixtureQuery)
    .mockImplementationOnce(async () => ({ data: fixtures, error: null }));
  const opponentQuery = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { name: "Kuzey SK" }, error: null }),
  };
  const from = vi.fn().mockReturnValueOnce(clubQuery).mockReturnValueOnce(fixtureQuery)
    .mockReturnValueOnce(opponentQuery);
  vi.mocked(getSupabaseServerClient).mockResolvedValue({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: signedIn ? { id: "menajer" } : null } }) },
    from,
  } as unknown as Awaited<ReturnType<typeof getSupabaseServerClient>>);
  return { from, clubQuery, fixtureQuery, opponentQuery };
}

afterEach(() => vi.restoreAllMocks());

it("başlama saatinde canlı maçı seçer ve sorguyu menajerin kulübüyle sınırlar", async () => {
  const earlier = { ...live, id: "onceki", kickoff_at: "2026-11-29T12:00:00Z" };
  const { from, clubQuery, fixtureQuery } = useDatabase([earlier, live, upcoming]);

  await expect(LiveMatchPage()).rejects.toThrow("/mac/mac-1/canli");
  expect(from.mock.calls).toEqual([["clubs"], ["member_fixtures"]]);
  expect(clubQuery.eq).toHaveBeenCalledWith("manager_id", "menajer");
  expect(fixtureQuery.eq.mock.calls).toEqual([["league_id", "lig"], ["season", 2]]);
  expect(fixtureQuery.or).toHaveBeenCalledWith("home_club_id.eq.mavi,away_club_id.eq.mavi");
  expect(fixtureQuery.is).toHaveBeenCalledWith("result", null);
  expect(fixtureQuery.order.mock.calls).toEqual([["kickoff_at"], ["id"]]);
});

it("en yakın maç kapalıysa rakibi, saati ve fikstür bağlantısını gösterir", async () => {
  const { opponentQuery } = useDatabase([upcoming, { ...upcoming, id: "daha-sonra", kickoff_at: "2026-12-04T12:00:00Z" }]);

  const html = renderToStaticMarkup(await LiveMatchPage());
  expect(html).toContain("Sıradaki maç: Kuzey SK");
  expect(html).toContain("15:00");
  expect(html).toContain("Canlı izleme maç saatinden 5 dakika önce açılır.");
  expect(html).toContain('href="/fikstur"');
  expect(opponentQuery.eq).toHaveBeenCalledWith("id", "rakip");
});

it("en yakın maçın açılma anında maç sayfasına yönlendirir", async () => {
  useDatabase([upcoming]);
  vi.mocked(Date.now).mockReturnValue(Date.parse(upcoming.kickoff_at) - 5 * 60_000);

  await expect(LiveMatchPage()).rejects.toThrow("/mac/siradaki/canli");
});

it("maç yoksa fikstür bağlantısını gösterir", async () => {
  useDatabase([]);

  const html = renderToStaticMarkup(await LiveMatchPage());
  expect(html).toContain("Sıradaki maçın yok.");
  expect(html).toContain('href="/fikstur"');
});

it("giriş yapan menajerin kulübü yoksa örnek maçı göstermez", async () => {
  const { from } = useDatabase([], false);

  expect(renderToStaticMarkup(await LiveMatchPage())).toContain("Sıradaki maçın yok.");
  expect(from.mock.calls).toEqual([["clubs"]]);
});

it("giriş yapmamış ziyaretçiye örnek maçı gösterir", async () => {
  const { from } = useDatabase([], false, false);

  expect(renderToStaticMarkup(await LiveMatchPage())).toBe("Örnek maç");
  expect(from).not.toHaveBeenCalled();
});
