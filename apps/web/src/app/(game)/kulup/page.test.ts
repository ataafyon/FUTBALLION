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
    or: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data, error: null }),
    single: vi.fn().mockResolvedValue({ data, error: null }),
  };
}

function useDatabase(...queries: object[]) {
  const from = vi.fn();
  for (const builder of queries) from.mockReturnValueOnce(builder);
  vi.mocked(getSupabaseServerClient).mockResolvedValue({
    from,
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "menajer" } }, error: null }) },
  } as unknown as Awaited<ReturnType<typeof getSupabaseServerClient>>);
  return from;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(loadClub).mockReturnValue({
    id: "local-club", name: "Taslakspor", shortName: "TAS", crest, kits, players: [],
    createdAt: "2026-12-01T10:00:00Z",
  });
});

it("sunucu kulübünü ve member_fixtures üzerinden sıradaki maçını gösterir", async () => {
  const club = query({
    id: "mavi", name: "Mavi Dalga Gücü", short_name: "MDG", crest, kits,
    facilities: { stadium: { level: 4 } }, league_id: "lig", worlds: { season_number: 2 },
  });
  const players = query(null);
  players.eq.mockResolvedValue({ data: [{ position: "GK", role: "GK", age: 23 }], error: null });
  const fixture = query({
    round: 1, kickoff_at: "2026-12-02T07:15:00+00:00", home_club_id: "mavi", away_club_id: "deneme",
  });
  const opponent = query({ name: "Deneme Spor", crest });
  const from = useDatabase(club, players, fixture, opponent);

  const html = renderToStaticMarkup(await ClubPage());

  expect(from.mock.calls).toEqual([["clubs"], ["players"], ["member_fixtures"], ["clubs"]]);
  expect(club.eq).toHaveBeenCalledWith("manager_id", "menajer");
  expect(club.order.mock.calls).toEqual([["created_at"], ["id"]]);
  expect(players.eq).toHaveBeenCalledWith("club_id", "mavi");
  expect(fixture.eq.mock.calls).toEqual([["league_id", "lig"], ["season", 2]]);
  expect(fixture.gt).toHaveBeenCalledWith("round", 0);
  expect(fixture.or).toHaveBeenCalledWith("home_club_id.eq.mavi,away_club_id.eq.mavi");
  expect(fixture.is).toHaveBeenCalledWith("result", null);
  expect(fixture.order.mock.calls).toEqual([["kickoff_at"], ["id"]]);
  expect(fixture.limit).toHaveBeenCalledWith(1);
  expect(opponent.eq).toHaveBeenCalledWith("id", "deneme");
  expect(html).toContain("Mavi Dalga Gücü logosu");
  expect(html).toContain("#0b3d2e");
  expect(html).toContain("1 oyuncu · Ortalama yaş 23");
  expect(html).toContain("Deneme Spor");
  expect(html).toContain("1. hafta · İç saha");
  expect(html).toContain("10:15");
  expect(html).toContain("Seviye 4");
  expect(loadClub).not.toHaveBeenCalled();
});

it("sunucu kulübü yoksa tarayıcıdaki kulüp taslağını gösterir", async () => {
  const from = useDatabase(query(null));

  const html = renderToStaticMarkup(await ClubPage());

  expect(from.mock.calls).toEqual([["clubs"]]);
  expect(html).toContain("Taslakspor");
  expect(html).toContain("Logoyu düzenle");
});

it("sunucuda ve tarayıcıda kulüp yoksa kurulum bağlantısını gösterir", async () => {
  useDatabase(query(null));
  vi.mocked(loadClub).mockReturnValue(null);

  const html = renderToStaticMarkup(await ClubPage());

  expect(html).toContain('href="/kulup-kur"');
  expect(html).toContain("Kulübünü kur");
});
