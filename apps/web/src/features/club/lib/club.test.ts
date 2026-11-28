import { describe, expect, it } from "vitest";
import { DEFAULT_CREST } from "../../crest/lib/options";
import { createDemoSeason, playNextRound } from "../../season/lib/demo-season";
import { quickFillSquad } from "../../team-builder/lib/quick-fill";
import { draftToPlayers } from "../../team-builder/lib/to-players";
import { findNextMatch, summarizeSquad, updateAppearance, type LocalClub } from "./club";

const club: LocalClub = {
  id: "local-club",
  name: "Yıldızspor",
  shortName: "YLD",
  crest: DEFAULT_CREST,
  kits: { home: { primary: "#0b3d2e", secondary: "#a6ff4d" } },
  players: draftToPlayers(quickFillSquad(3), "local-club"),
  createdAt: "2026-11-28T12:00:00Z",
};

describe("kadro özeti", () => {
  it("oyuncu sayısını, yuvarlanmış yaş ortalamasını ve tüm mevkileri verir", () => {
    const [player] = club.players;
    expect(summarizeSquad([
      { ...player, position: "GK", age: 20 },
      { ...player, position: "GK", age: 21 },
      { ...player, position: "DF", age: 23 },
    ])).toEqual({ count: 3, averageAge: 21.3, positions: { GK: 2, DF: 1, MF: 0, FW: 0 } });
  });

  it("boş kadro için yaş ortalaması vermez", () => {
    expect(summarizeSquad([])).toEqual({ count: 0, averageAge: null, positions: { GK: 0, DF: 0, MF: 0, FW: 0 } });
  });
});

describe("sıradaki maç", () => {
  const season = createDemoSeason(club, 42, "2026-12-01");

  it("fikstür sırasından bağımsız olarak doğru haftayı, rakibi ve sahayı bulur", () => {
    const after = playNextRound(season);
    const expected = after.fixtures.find((f) => f.round === 2 && [f.homeClubId, f.awayClubId].includes(club.id));
    const match = findNextMatch({ ...after, fixtures: [...after.fixtures].reverse() }, club.id);
    expect(expected).toBeDefined();
    expect(match?.fixture).toBe(expected);
    expect(match?.atHome).toBe(expected?.homeClubId === club.id);
    expect(match?.opponent.id).toBe(match?.atHome ? expected?.awayClubId : expected?.homeClubId);
  });

  it("sezon veya kalan maç yoksa sonuç vermez", () => {
    expect(findNextMatch(null, club.id)).toBeNull();
    expect(findNextMatch({ ...season, nextRound: 31 }, club.id)).toBeNull();
    expect(findNextMatch(season, "bilinmeyen-kulup")).toBeNull();
  });
});

describe("kulüp görünümü", () => {
  it("eski kulüp kaydını koruyarak yalnızca logo ve formaları günceller", () => {
    const appearance = {
      crest: { ...DEFAULT_CREST, text: "YAN" },
      kits: { ...club.kits, away: { primary: "#c9d1d9", secondary: "#0e0f14" } },
    };
    const original = structuredClone(club);
    const updated = updateAppearance(club, appearance);
    expect(updated).toEqual({ ...original, ...appearance, crest: { ...appearance.crest, text: "YLD" } });
    expect(club).toEqual(original);
  });
});
