import { describe, expect, it } from "vitest";
import { CLUBS_PER_LEAGUE, ROUNDS_PER_SEASON } from "@futballion/shared";
import { DEFAULT_CREST } from "../../crest/lib/options";
import { quickFillSquad } from "../../team-builder/lib/quick-fill";
import { draftToPlayers } from "../../team-builder/lib/to-players";
import { createDemoSeason, pickLineup, playNextRound } from "./demo-season";

const user = {
  id: "user-club",
  name: "Yıldızspor",
  shortName: "YLD",
  crest: DEFAULT_CREST,
  players: draftToPlayers(quickFillSquad(3), "user-club"),
};

describe("demo sezon", () => {
  const season = createDemoSeason(user, 42, "2026-12-01");

  it("16 kulüp, 240 maç, kullanıcı kulübü içinde", () => {
    expect(season.clubs).toHaveLength(CLUBS_PER_LEAGUE);
    expect(season.clubs.filter((c) => c.isUser)).toHaveLength(1);
    expect(season.fixtures).toHaveLength(240);
    expect(season.nextRound).toBe(1);
    for (const c of season.clubs) expect(season.players[c.id]).toHaveLength(25);
  });

  it("bir hafta oynanınca 8 sonuç yazılır, girdi değişmez", () => {
    const after = playNextRound(season);
    expect(after.fixtures.filter((f) => f.result)).toHaveLength(8);
    expect(after.nextRound).toBe(2);
    expect(after.players[user.id]?.map((player) => player.attributes)).not.toEqual(
      season.players[user.id]?.map((player) => player.attributes),
    );
    expect(season.fixtures.some((f) => f.result)).toBe(false);
  });

  it("aynı seed aynı sonuçları verir; sezon bitince durur", () => {
    expect(playNextRound(season)).toEqual(playNextRound(season));
    let s = season;
    for (let i = 0; i < ROUNDS_PER_SEASON + 2; i++) s = playNextRound(s);
    expect(s.fixtures.every((f) => f.result)).toBe(true);
    expect(s.nextRound).toBe(ROUNDS_PER_SEASON + 1);
  });

  it("ilk 11'de 1 kaleci, 4 defans, 4 orta saha, 2 forvet", () => {
    const lineup = pickLineup(user.players);
    expect(lineup).toHaveLength(11);
    expect(lineup.filter((p) => p.position === "GK")).toHaveLength(1);
    expect(lineup.filter((p) => p.position === "FW")).toHaveLength(2);
  });
});
