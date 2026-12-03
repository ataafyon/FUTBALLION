import { DEMO_SCRIPT, type MatchScript } from "@futballion/match-script";
import type { MatchResult } from "@futballion/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import MatchPage from "./mac/[id]/page";
import MatchImage from "./mac/[id]/opengraph-image";
import GoalPage from "./gol/[id]/[n]/page";
import GoalImage from "./gol/[id]/[n]/opengraph-image";
import { broadcastEnded } from "./shared-match";

const tables = vi.hoisted(() => new Map<string, unknown>());
vi.mock("server-only", () => ({}));
vi.mock("../../lib/supabase/env", () => ({ supabaseEnv: {} }));
vi.mock("../../lib/supabase/admin", () => ({
  getSupabaseAdminClient: () => ({
    from: (name: string) => {
      let key = name;
      const query = {
        select: (columns: string) => { if (columns === "broadcast") key = "broadcast"; return query; }, eq: () => query, maybeSingle: () => query, order: () => query,
        in: async () => ({ data: tables.get(key), error: null }),
        overrideTypes: async () => ({ data: tables.get(key), error: null }),
      };
      return query;
    },
  }),
}));
vi.mock("../../features/live-match/LiveMatch", () => ({
  LiveMatch: ({ script }: { script: MatchScript }) => <output data-clip-ms={script.durationMs} />,
}));

const id = "7815784a-ead5-4b96-a5f5-15c484411389";
const matchParams = { params: Promise.resolve({ id }) };
const goalParams = { params: Promise.resolve({ id, n: "1" }) };
const kickoff = "2026-12-03T09:00:00Z";
const secondStart = "2026-12-03T09:06:00Z";
const segments = [
  { segment: 1, published_at: kickoff, duration_ms: 180_000 },
  { segment: 2, published_at: secondStart, duration_ms: 180_000 },
];
const result: MatchResult = {
  homeTeamId: "home", awayTeamId: "away", homeGoals: 1, awayGoals: 0,
  events: [{ type: "goal", minute: 52, teamId: "home", playerId: "scorer" }],
  playerNames: { scorer: "Deniz Kor" },
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  tables.set("fixtures", { kickoff_at: kickoff, played_at: null, result });
  tables.set("fixture_segments", segments);
  const home = { primary: "#1f7a4e", secondary: "#0b3d2e" };
  tables.set("clubs", [
    { id: "home", name: "Kor Yıldızı", short_name: "KOR", kits: { home }, email: "gizli@example.invalid" },
    { id: "away", name: "Kuzey Kalesi", short_name: "KUZ", kits: { home } },
  ]);
});

afterEach(() => {
  tables.clear();
  vi.useRealTimers();
});

it("ikinci yarı yayın sonuna kadar sayfaları ve görselleri 404 döndürür", async () => {
  vi.setSystemTime(new Date("2026-12-03T09:08:59.999Z"));
  await expect(MatchPage(matchParams)).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  await expect(GoalPage(goalParams)).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  expect((await MatchImage(matchParams)).status).toBe(404);
  expect((await GoalImage(goalParams)).status).toBe(404);
});

it("ilk yarı tek başına tamamlanmış yayın sayılmaz", () => {
  expect(broadcastEnded(segments.slice(0, 1), Date.parse(kickoff), Date.parse("2026-12-03T10:00:00Z"))).toBe(false);
});

it("yayın bittiğinde oturum sorgulamadan skoru ve golcüyü gösterir", async () => {
  vi.setSystemTime(new Date("2026-12-03T09:09:00Z"));
  const html = renderToStaticMarkup(await MatchPage(matchParams));
  expect(html).toContain("Kor Yıldızı");
  expect(html).toContain("Kuzey Kalesi");
  expect(html).toContain("1 – 0");
  expect(html).toContain("52′ Deniz Kor");
  expect(html).not.toContain("gizli@example.invalid");
});

it("bitmis golun klibini sayfaya aktarir", async () => {
  vi.setSystemTime(new Date("2026-12-03T09:09:00Z"));
  const goal = DEMO_SCRIPT.actions.find((action) => action.kind === "goal")!;
  tables.set("broadcast", [
    { broadcast: { players: DEMO_SCRIPT.players, substitutes: [], actions: [] } },
    { broadcast: { players: [], substitutes: [], actions: [{ ...goal, t: 12_000, minute: 52 }] } },
  ]);
  expect(renderToStaticMarkup(await GoalPage(goalParams))).toContain('data-clip-ms="15000"');
});

it("gol bağlantısının görselini 1200×630 PNG olarak üretir", async () => {
  vi.setSystemTime(new Date("2026-12-03T09:09:00Z"));
  const response = await GoalImage(goalParams);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("image/png");
  const png = new DataView(await response.arrayBuffer());
  expect(png.getUint32(0)).toBe(0x89504e47);
  expect(png.getUint32(16)).toBe(1200);
  expect(png.getUint32(20)).toBe(630);
});
