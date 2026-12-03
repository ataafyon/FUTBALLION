import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { loadClub } from "../../../features/team-builder/lib/storage";
import { getSupabaseServerClient } from "../../../lib/supabase/server";
import ClubPage from "./page";

vi.mock("server-only", () => ({}));
vi.mock("../../../lib/supabase/server", () => ({ getSupabaseServerClient: vi.fn() }));
vi.mock("../../../features/team-builder/lib/storage", () => ({ loadClub: vi.fn() }));
vi.mock("../../../features/season/useSeason", () => ({
  useSeason: () => ({ season: null, loading: false }),
}));
vi.mock("../../../features/club/components/AppearanceEditor", () => ({ AppearanceEditor: () => null }));

// Statik render sırasında yerel depodan okuma etkisini bir kez çalıştır.
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return {
    ...react,
    useEffect: (effect: () => void) => {
      const ran = react.useRef(false);
      if (!ran.current) {
        ran.current = true;
        effect();
      }
    },
  };
});

const crest = { type: "uploaded", url: "data:image/png;base64,AAAA" } as const;
const kits = { home: { primary: "#0b3d2e", secondary: "#a6ff4d" } };

function query(data: unknown) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data, error: null }),
    single: vi.fn().mockResolvedValue({ data, error: null }),
  };
}

const rpc = vi.fn();

function useDatabase(...queries: object[]) {
  const from = vi.fn();
  for (const builder of queries) from.mockReturnValueOnce(builder);
  vi.mocked(getSupabaseServerClient).mockResolvedValue({
    from,
    rpc,
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "menajer" } }, error: null }) },
  } as unknown as Awaited<ReturnType<typeof getSupabaseServerClient>>);
  return from;
}

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ data: [{ id: "e1", fixture_id: "m1", kind: "wages", amount: -650, season: 2, round: 1,
    kickoff_at: "2026-12-01T07:15:00+00:00" }], error: null });
  vi.mocked(loadClub).mockReturnValue({
    id: "local-club", name: "Taslakspor", shortName: "TAS", crest, kits, players: [],
    createdAt: "2026-12-01T10:00:00Z",
  });
});

it("sunucu kulübünün ana sayfa panosunu gösterir", async () => {
  const club = query({ id: "mavi", budget: -1250, kits, league_id: "lig", leagues: { tier: 3 }, worlds: { season_number: 2 } });
  const list = (data: unknown) => ({ ...query(null), returns: vi.fn().mockResolvedValue({ data, error: null }) });
  const clubs = list([
    { id: "mavi", name: "Mavi Dalga Gücü", short_name: "MDG", crest },
    { id: "deneme", name: "Deneme Spor", short_name: "DEN", crest },
  ]);
  const fixtures = list([
    { id: "m1", round: 1, kickoff_at: "2026-12-01T07:15:00+00:00", home_club_id: "deneme", away_club_id: "mavi", result: { homeGoals: 0, awayGoals: 2 } },
    { id: "m2", round: 2, kickoff_at: "2026-12-02T07:15:00+00:00", home_club_id: "mavi", away_club_id: "deneme", result: null },
  ]);
  const players = list([{ id: "p1", first_name: "Ali", last_name: "Kaleci", shirt_number: 1 }]);
  const tactic = query(null);
  const trophies = query(null);
  trophies.order
    .mockReturnValueOnce(trophies)
    .mockReturnValueOnce(trophies)
    .mockResolvedValueOnce({ data: [{ id: "k1", season: 3, tier: 1 }], error: null });
  const from = useDatabase(club, clubs, fixtures, players, tactic, trophies);

  const html = renderToStaticMarkup(await ClubPage());

  expect(from.mock.calls).toEqual([["clubs"], ["clubs"], ["member_fixtures"], ["players"], ["tactics"], ["club_trophies"]]);
  expect(trophies.eq.mock.calls).toEqual([["club_id", "mavi"], ["kind", "cup"]]);
  expect(trophies.order).toHaveBeenNthCalledWith(1, "season", { ascending: false });
  expect(html).toContain("3. Sezon · 1. Lig Kupası");
  expect(html).toContain('href="/kulup/deneme"');
  expect(club.eq).toHaveBeenCalledWith("manager_id", "menajer");
  expect(club.order.mock.calls).toEqual([["created_at"], ["id"]]);
  expect(clubs.eq).toHaveBeenCalledWith("league_id", "lig");
  expect(fixtures.eq.mock.calls).toEqual([["league_id", "lig"], ["season", 2]]);
  expect(fixtures.in).toHaveBeenCalledWith("kind", ["league", "cup"]);
  expect(players.eq).toHaveBeenCalledWith("club_id", "mavi");
  expect(tactic.eq).toHaveBeenCalledWith("club_id", "mavi");
  expect(html).toContain("Mavi Dalga Gücü logosu");
  expect(html).toContain("Deneme Spor");
  expect(html).toContain("Lig • 2. Hafta");
  expect(html).toContain("10:15");
  expect(html).toContain("Taktik kur");
  expect(html).toContain("0 – 2");
  expect(rpc).toHaveBeenCalledWith("recent_club_match_ledger", { p_club: "mavi" });
  expect(html).toContain("Finans");
  expect(html).toContain("-1.250 AS");
  expect(html).toContain("Maaş");
  expect(html).toContain("-650 AS");
  expect(loadClub).not.toHaveBeenCalled();
});

it("sunucu kulübü yoksa tarayıcıdaki kulüp taslağını gösterir", async () => {
  const from = useDatabase(query(null));

  const html = renderToStaticMarkup(await ClubPage());

  expect(from.mock.calls).toEqual([["clubs"]]);
  expect(html).toContain("Taslakspor");
  expect(html).toContain("Henüz kupa yok");
  expect(html).toContain("Logoyu düzenle");
});

it("sunucuda ve tarayıcıda kulüp yoksa kurulum bağlantısını gösterir", async () => {
  useDatabase(query(null));
  vi.mocked(loadClub).mockReturnValue(null);

  const html = renderToStaticMarkup(await ClubPage());

  expect(html).toContain('href="/kulup-kur"');
  expect(html).toContain("Kulübünü kur");
});
