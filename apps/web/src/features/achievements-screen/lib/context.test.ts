import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "@futballion/achievements";
import { DEFAULT_CREST } from "../../crest/lib/options";
import { createDemoSeason, playNextRound } from "../../season/lib/demo-season";
import type { LocalSeason } from "../../season/lib/types";
import { quickFillSquad } from "../../team-builder/lib/quick-fill";
import { draftToPlayers } from "../../team-builder/lib/to-players";
import { achievementSummary, achievementViews, buildAchievementContext, evaluateSeason, suffixFor } from "./context";

const user = {
  id: "user-club",
  name: "Yıldızspor",
  shortName: "YLD",
  crest: DEFAULT_CREST,
  players: draftToPlayers(quickFillSquad(3), "user-club"),
};
const fresh = createDemoSeason(user, 42, "2026-12-01");
let full: LocalSeason = fresh;
for (let i = 0; i < 30; i++) full = playNextRound(full);

describe("buildAchievementContext", () => {
  it("kullanıcının kulübü, tüm fikstür ve 3. Lig tablosu", () => {
    const ctx = buildAchievementContext(fresh)!;
    expect(ctx.clubId).toBe("user-club");
    expect(ctx.matches).toHaveLength(240);
    expect(ctx.standings).toHaveLength(1);
    expect(ctx.standings[0]).toMatchObject({ tier: 3, completed: false });
    expect(ctx.standings[0]!.rows).toHaveLength(16);
  });

  it("sezon bitince tablo tamamlandı sayılır", () => {
    expect(buildAchievementContext(full)!.standings[0]!.completed).toBe(true);
  });

  it("kullanıcı kulübü yoksa null", () => {
    expect(buildAchievementContext({ ...fresh, clubs: fresh.clubs.map((c) => ({ ...c, isUser: false })) })).toBeNull();
  });
});

describe("evaluateSeason", () => {
  it("sezon yoksa veya hiç maç yoksa 20 rozetin hiçbiri kazanılmamış", () => {
    for (const views of [evaluateSeason(null), evaluateSeason(fresh)]) {
      expect(views).toHaveLength(ACHIEVEMENTS.length);
      expect(views.every((v) => !v.earned)).toBe(true);
    }
  });

  it("tam sezon sonunda bazı maç rozetleri kazanılır", () => {
    const earned = evaluateSeason(full).filter((v) => v.earned).map((v) => v.id);
    expect(earned.length).toBeGreaterThan(0);
    // 30 maçta en az bir galibiyet ya da beraberlik olur
    expect(earned.some((id) => id === "first-win" || id === "first-draw")).toBe(true);
  });

  it("tesis seviyesi rozetleri tesis verisinden gelir", () => {
    const level = (n: number) => ({ level: n, upgradeCompletesAt: null });
    const views = evaluateSeason(fresh, { stadium: level(10), trainingGround: level(5) });
    const earned = new Set(views.filter((v) => v.earned).map((v) => v.id));
    expect(earned.has("facility-builder")).toBe(true);
    expect(earned.has("stadium-master")).toBe(true);
    expect(earned.has("training-master")).toBe(true);
  });
});

describe("özet", () => {
  it("kazanılan sayısı, yüzde ve Türkçe metin", () => {
    const views = achievementViews(["first-win", "home-win", "away-win", "first-draw"]);
    expect(achievementSummary(views)).toEqual({ earned: 4, total: 20, percent: 20, text: "20 rozetten 4'ü kazanıldı" });
    expect(achievementSummary(achievementViews([])).text).toBe("20 rozetten 0'ı kazanıldı");
  });

  it("sayıya uygun ek", () => {
    expect([1, 2, 3, 6, 9, 10, 12, 20].map((n) => `${n}'${suffixFor(n)}`)).toEqual([
      "1'i", "2'si", "3'ü", "6'sı", "9'u", "10'u", "12'si", "20'si",
    ]);
  });
});
