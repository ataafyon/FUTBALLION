import { describe, expect, it } from "vitest";
import { DEFAULT_CREST } from "../../crest/lib/options";
import { createDemoSeason, playNextRound } from "../../season/lib/demo-season";
import { quickFillSquad } from "../../team-builder/lib/quick-fill";
import { draftToPlayers } from "../../team-builder/lib/to-players";
import { buildNewsFeed, playerNameMap } from "./feed";

const user = {
  id: "user-club",
  name: "Yıldızspor",
  shortName: "YLD",
  crest: DEFAULT_CREST,
  players: draftToPlayers(quickFillSquad(3), "user-club"),
};
const fresh = createDemoSeason(user, 42, "2026-12-01");
const afterThree = playNextRound(playNextRound(playNextRound(fresh)));

describe("buildNewsFeed", () => {
  it("hiç maç oynanmadıysa boş", () => {
    expect(buildNewsFeed(fresh)).toEqual([]);
  });

  it("her oynanmış maç için bir haber: 3 hafta × 8 maç", () => {
    const feed = buildNewsFeed(afterThree);
    expect(feed).toHaveLength(24);
    for (const item of feed) {
      expect(item.headline.length).toBeGreaterThan(10);
      expect(item.summary.length).toBeGreaterThan(10);
      expect(item.headline).not.toMatch(/undefined/);
    }
  });

  it("en yeni hafta üstte; her haftada kullanıcının maçı ilk", () => {
    const feed = buildNewsFeed(afterThree);
    expect(feed.map((i) => i.round)).toEqual([...feed.map((i) => i.round)].sort((a, b) => b - a));
    expect(feed[0]).toMatchObject({ round: 3, isUser: true });
    expect(feed[8]).toMatchObject({ round: 2, isUser: true });
  });

  it("sadece benim maçlarım filtresi", () => {
    const mine = buildNewsFeed(afterThree, true);
    expect(mine).toHaveLength(3);
    expect(mine.every((i) => i.isUser)).toBe(true);
  });

  it("aynı sezon aynı haberleri üretir", () => {
    expect(buildNewsFeed(afterThree)).toEqual(buildNewsFeed(afterThree));
  });

  it("skorlar maç sonucuyla aynı", () => {
    for (const item of buildNewsFeed(afterThree)) {
      expect(item.homeGoals).toBe(item.fixture.result?.homeGoals);
      expect(item.awayGoals).toBe(item.fixture.result?.awayGoals);
    }
  });
});

describe("playerNameMap", () => {
  it("tüm kulüplerin oyuncularını ad soyad olarak eşler", () => {
    const names = playerNameMap(fresh);
    expect(Object.keys(names)).toHaveLength(16 * 25);
    const first = user.players[0]!;
    expect(names[first.id]).toBe(`${first.firstName} ${first.lastName}`);
  });
});
