import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { FixturesScreen } from "./FixturesScreen";
import type { RemoteSchedule } from "./lib/remote-fixtures";

const crest = { type: "uploaded", url: "data:image/png;base64," } as const;
const schedule: RemoteSchedule = {
  season: 1,
  rounds: [1],
  nextRound: 1,
  fixtures: [{
    id: "6f1c2d3e-0000-4000-8000-000000000001", leagueId: "lig", season: 1, round: 1,
    kickoffAt: "2026-12-01T07:00:00.000Z", homeClubId: "ev", awayClubId: "dep", seed: 0, result: null,
  }],
  clubs: [
    { id: "ev", name: "Poyraz SK", shortName: "POY", crest, isUser: true },
    { id: "dep", name: "Lodosspor", shortName: "LOD", crest, isUser: false },
  ],
} as never;

// Uygulamanın "@/" yolu testte çözülmez; arma görseli bu testin konusu değil.
vi.mock("@/features/crest/components/ClubCrest", () => ({ ClubCrest: () => null }));
vi.mock("@/features/season/useSeason", () => ({
  useSeason: () => ({ season: { ...schedule, nextRound: 1 }, loading: false, playNextRound: vi.fn() }),
}));

it("sunucu fikstüründe maç satırı canlı izleme sayfasına gider (devre arası paneli orada)", () => {
  const html = renderToStaticMarkup(createElement(FixturesScreen, { remoteSchedule: schedule }));
  expect(html).toContain('href="/mac/6f1c2d3e-0000-4000-8000-000000000001/canli"');
});

it("demo fikstürde sunucu sayfası olmadığı için link vermez", () => {
  const html = renderToStaticMarkup(createElement(FixturesScreen, { remoteSchedule: null }));
  expect(html).toContain("Poyraz SK");
  expect(html).not.toContain("/canli");
});
