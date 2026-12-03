import { createElement, type FunctionComponent, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AchievementsScreen } from "../achievements-screen/AchievementsScreen";
import { FixturesScreen } from "../fixtures/FixturesScreen";
import { NewsFeedScreen } from "../news-feed/NewsFeedScreen";
import { SquadScreen } from "../squad/SquadScreen";
import { DemoStandingsScreen } from "../standings/DemoStandingsScreen";
import { StatsScreen } from "../stats-screen/StatsScreen";
import { LoadingStatus } from "./LoadingStatus";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}), usePathname: () => "/" }));
// Vitest "@/" yolunu çözmez: ekranların kullandığı modüller gerçek dosyalarına yönlendirilir.
vi.mock("@/features/season/LoadingStatus", () => import("./LoadingStatus"));
vi.mock("@/features/season/useSeason", () => import("./useSeason"));
vi.mock("@/features/crest/components/ClubCrest", () => ({ ClubCrest: () => null }));
vi.mock("@/features/facilities/lib/storage", () => import("../facilities/lib/storage"));
vi.mock("@/features/avatar/PlayerAvatar", () => ({ PlayerAvatar: () => null }));
vi.mock("@/features/avatar/lib/extras", () => import("../avatar/lib/extras"));
vi.mock("@/features/team-builder/lib/storage", () => import("../team-builder/lib/storage"));

describe("yükleniyor yazısı", () => {
  it("erişilebilir durum yazısı olarak görünür", () => {
    expect(renderToStaticMarkup(createElement(LoadingStatus, { label: "Kadro" })))
      .toBe('<p role="status" class="text-brand-silver">Kadro yükleniyor…</p>');
  });

  // Sunucuda ilk çizimde tarayıcı deposu henüz okunmamıştır: ekranlar boş değil, durum yazısı gösterir.
  it.each([
    ["Haberler", NewsFeedScreen, {}],
    ["Rozetler", AchievementsScreen, {}],
    ["İstatistikler", StatsScreen, {}],
    ["Puan durumu", DemoStandingsScreen, {}],
    ["Fikstür", FixturesScreen, { remoteSchedule: null }],
    ["Kadro", SquadScreen, {}],
  ] as [string, FunctionComponent<object>, object][])("%s ekranı yüklenirken boş kalmaz", (label, screen, props) => {
    const html = renderToStaticMarkup(createElement(screen, props) as ReactElement);
    expect(html).toContain(`role="status"`);
    expect(html).toContain(`${label} yükleniyor…`);
  });
});
