import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Fixture, Player } from "@futballion/shared";
import { ScoutingReportCard } from "./ScoutingReportCard";
import { demoScoutingReport } from "./lib/demo";
import { buildScoutingReport, type ScoutingClub } from "./lib/report";

const crest = { type: "uploaded" as const, url: "data:image/png;base64,AA==" };
const club = (id: string, isUser = false) => ({ id, name: `${id} Spor`, shortName: id.toUpperCase(), crest, isUser });
const CLUBS: ScoutingClub[] = ["rakip", "biz", "a", "b", "c", "d", "e", "f"].map((id) => club(id));

function played(round: number, home: string, away: string, hg: number, ag: number, formation?: "4-3-3" | "4-4-2"): Fixture {
  return {
    id: `m${round}-${home}`,
    leagueId: "l",
    season: 1,
    round,
    kickoffAt: `2026-12-${String(round).padStart(2, "0")}T18:00:00Z`,
    homeClubId: home,
    awayClubId: away,
    seed: 0,
    result: {
      homeTeamId: home,
      awayTeamId: away,
      homeGoals: hg,
      awayGoals: ag,
      events: [],
      lineups: formation ? { [home === "rakip" ? "home" : "away"]: { formation, playerIds: [] } } : {},
    },
  };
}

describe("ScoutingReportCard", () => {
  const fixtures = [
    played(6, "rakip", "f", 1, 0, "4-4-2"),
    played(2, "a", "rakip", 0, 1, "4-3-3"),
    played(4, "c", "rakip", 2, 2, "4-3-3"),
    played(3, "rakip", "b", 3, 0, "4-3-3"),
    played(5, "rakip", "d", 0, 1, "4-4-2"),
    played(1, "rakip", "e", 1, 1, "4-3-3"),
  ];
  const report = buildScoutingReport({ opponentId: "rakip", fixtures, clubs: CLUBS })!;
  const html = renderToStaticMarkup(createElement(ScoutingReportCard, { report }));

  it("son 5 maçı tarih sırasıyla gösterir", () => {
    const rounds = [...html.matchAll(/data-round="(\d+)"/g)].map((m) => Number(m[1]));
    expect(rounds).toEqual([2, 3, 4, 5, 6]);
  });

  it("sonuç harfini ekran okuyucuya tam kelimeyle okutur", () => {
    expect(html).toContain('<span aria-hidden="true">G</span><span class="sr-only">Galibiyet</span>');
    expect(html).toContain('<span class="sr-only">Beraberlik</span>');
    expect(html).toContain('<span class="sr-only">Mağlubiyet</span>');
  });

  it("diziliş sıklıklarını gösterir", () => {
    const list = html.slice(html.indexOf('data-testid="dizilisler"'));
    expect(list.indexOf("4-3-3")).toBeLessThan(list.indexOf("4-4-2"));
    expect(html).toContain("×3");
    expect(html).toContain("×2");
  });

  it("rakip adını, iç/dış sahayı ve gizlilik notunu gösterir", () => {
    expect(html).toContain("rakip Spor");
    expect(html).toContain("İç saha");
    expect(html).toContain("Deplasman");
    expect(html).toContain("Rakibin bir sonraki taktiği");
  });
});

describe("demoScoutingReport", () => {
  const player = (id: string, suspensionMatches: number) =>
    ({ id, firstName: "Oyuncu", lastName: id, suspensionMatches }) as unknown as Player;
  const season = {
    clubs: [club("biz", true), club("rakip"), club("a")],
    fixtures: [played(1, "rakip", "a", 2, 0), { ...played(2, "biz", "rakip", 0, 0), result: null }],
    players: { rakip: [player("r1", 1), player("r2", 0)] },
    get tactics(): never {
      throw new Error("Rapor rakibin kaydedilmiş taktiğini okumamalı");
    },
  };

  it("sıradaki rakibi bulur, taktik kaydına dokunmaz, cezalıları listeler", () => {
    const report = demoScoutingReport(season)!;
    expect(report.opponent.id).toBe("rakip");
    expect(report.recent).toHaveLength(1);
    expect(report.formations).toEqual([]);
    expect(report.suspended.map((p) => p.id)).toEqual(["r1"]);
  });
});
