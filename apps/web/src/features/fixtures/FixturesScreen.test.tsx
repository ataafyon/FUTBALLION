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

vi.mock("../crest/components/ClubCrest", () => ({ ClubCrest: () => null }));
vi.mock("../season/useSeason", () => ({
  useSeason: () => ({ season: { ...schedule, nextRound: 1 }, loading: false, playNextRound: vi.fn() }),
}));

const [fixture] = schedule.fixtures;
const kickoffMs = Date.parse(fixture.kickoffAt);
const matchHref = 'href="/mac/6f1c2d3e-0000-4000-8000-000000000001/canli"';

it("fikstür bağlantısı tam beş dakika kala açılır", () => {
  const render = (serverNowMs: number) => renderToStaticMarkup(createElement(FixturesScreen, {
    remoteSchedule: { ...schedule, serverNowMs },
  }));
  expect(render(kickoffMs - 5 * 60_000 - 1)).not.toContain(matchHref);
  expect(render(kickoffMs - 5 * 60_000)).toContain(matchHref);
});

it("sonucu olan maçın fikstür bağlantısı kalır", () => {
  const result = { homeTeamId: "ev", awayTeamId: "dep", homeGoals: 1, awayGoals: 0, events: [] };
  const html = renderToStaticMarkup(createElement(FixturesScreen, {
    remoteSchedule: { ...schedule, fixtures: [{ ...fixture, result }], serverNowMs: kickoffMs + 90 * 60_000 },
  }));
  expect(html).toContain(matchHref);
});

it("demo fikstürde sunucu sayfası olmadığı için link vermez", () => {
  const html = renderToStaticMarkup(createElement(FixturesScreen, { remoteSchedule: null }));
  expect(html).toContain("Poyraz SK");
  expect(html).not.toContain("/canli");
});
