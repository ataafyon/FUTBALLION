import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DEFAULT_CREST } from "../../crest/lib/options";
import { ClubDashboard } from "../components/ClubDashboard";
import { buildClubDashboard, type DashboardFixtureRow } from "./dashboard";

const clubs = ["a", "b", "c", "d", "e", "f"].map((id) => ({
  id, name: `Kulüp ${id.toUpperCase()}`, short_name: id.toUpperCase(), crest: DEFAULT_CREST,
}));
const kit = { primary: "#0b3d2e", secondary: "#a6ff4d" };

function fixture(id: string, round: number, day: number, home: string, away: string, goals?: [number, number]): DashboardFixtureRow {
  return {
    id, round, kickoff_at: `2026-12-0${day}T17:45:00+00:00`, home_club_id: home, away_club_id: away,
    result: goals ? { homeGoals: goals[0], awayGoals: goals[1] } : null,
  };
}

const fixtures = [
  fixture("m1", 1, 1, "a", "b", [2, 0]),
  fixture("m2", 1, 1, "c", "d", [1, 1]),
  fixture("m3", 1, 1, "e", "f", [3, 0]),
  fixture("m4", 2, 2, "f", "a", [0, 1]),
  fixture("m5", 2, 2, "b", "c", [0, 4]),
  fixture("m6", 2, 2, "d", "e", [2, 2]),
  fixture("m7", 3, 3, "a", "c"),
  fixture("m8", 3, 4, "a", "d"),
];

const players = Array.from({ length: 11 }, (_, index) => ({
  id: `p${index}`, first_name: "Ali", last_name: `Oyuncu${index}`, shirt_number: index + 1,
}));

describe("kulüp ana sayfası", () => {
  const data = buildClubDashboard({
    clubId: "f", kit, tier: 3, clubs, fixtures, players,
    tactic: { formation: "4-4-2", starting_eleven: players.map(({ id }) => id) },
  })!;

  it("sıradaki maç kulübün en erken oynanmamış lig maçıdır", () => {
    const own = buildClubDashboard({ clubId: "a", kit, tier: 3, clubs, fixtures, players, tactic: null })!;
    expect(own.nextMatch).toMatchObject({ id: "m7", round: 3, home: { id: "a" }, away: { id: "c" } });
    expect(data.nextMatch).toBeNull();
  });

  it("puan durumunda ilk 4 ve ilk 4'te değilse kendi kulübü yer alır", () => {
    expect(data.standings.map(({ team }) => team.id)).toEqual(["a", "c", "e", "d", "f"]);
    expect(data.standings.at(-1)).toMatchObject({ position: 5, played: 2, points: 0, isUser: true });
  });

  it("sıradaki kupa maçını gösterir ve kupa sonucunu puana katmaz", () => {
    const own = buildClubDashboard({
      clubId: "a", kit, tier: 3, clubs, players, tactic: null,
      fixtures: [...fixtures,
        { ...fixture("kupa-1", 1, 1, "a", "b", [5, 0]), kind: "cup" },
        { ...fixture("kupa-1b", 1, 1, "c", "d", [1, 0]), kind: "cup" },
        { ...fixture("kupa-2", 2, 2, "a", "c"), kind: "cup" },
      ],
    })!;
    expect(own.nextMatch).toMatchObject({ id: "kupa-2", kind: "cup" });
    expect(own.standings.find(({ isUser }) => isUser)).toMatchObject({ played: 2, points: 6 });
  });

  it("son maçlar en yeniden eskiye en fazla 3 lig maçıdır, dostluk maçı girmez", () => {
    const withFriendly = buildClubDashboard({
      clubId: "a", kit, tier: 3, clubs, players, tactic: null,
      fixtures: [...fixtures, fixture("dost", 0, 3, "a", "b", [5, 0])],
    })!;
    expect(withFriendly.recent.map(({ id }) => id)).toEqual(["m4", "m1"]);
    expect(withFriendly.recent[0]).toMatchObject({ homeGoals: 0, awayGoals: 1 });
  });

  it("ilk 11 dizilişteki yerlerine forma numarasıyla yerleşir, kaleci altta", () => {
    expect(data.lineup?.players).toHaveLength(11);
    const keeper = data.lineup!.players.find(({ keeper }) => keeper)!;
    expect(keeper).toMatchObject({ shirtNumber: 1 });
    expect(keeper.y).toBeGreaterThan(80);
    expect(buildClubDashboard({ clubId: "f", kit, tier: 3, clubs, fixtures, players, tactic: null })!.lineup).toBeNull();
  });

  it("ekranda sıradaki maç, armalar ve tek ana eylem görünür", () => {
    const own = buildClubDashboard({ clubId: "a", kit, tier: 3, clubs, fixtures, players, tactic: null })!;
    const html = renderToStaticMarkup(createElement(ClubDashboard, { ...own, serverNowMs: Date.parse("2026-12-03T12:00:00Z") }));
    expect(html).toContain("Sıradaki maç");
    expect(html).toContain("Lig • 3. Hafta");
    expect(html).toContain("20:45");
    expect(html).toContain("Maça hazırlan");
    expect(html).toContain("Taktik kur");
    expect(html).toContain("Kulüp A logosu");
  });

  it("maça 5 dakika kala ana eylem canlı izlemeye döner", () => {
    const own = buildClubDashboard({ clubId: "a", kit, tier: 3, clubs, fixtures, players, tactic: null })!;
    const html = renderToStaticMarkup(createElement(ClubDashboard, { ...own, serverNowMs: Date.parse("2026-12-03T17:41:00Z") }));
    expect(html).toContain("Canlı izle");
    expect(html).toContain("/mac/m7/canli");
  });
});
