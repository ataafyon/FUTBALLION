import { describe, expect, it } from "vitest";
import { DEFAULT_CREST } from "../../crest/lib/options";
import { createDemoSeason, playNextRound } from "../../season/lib/demo-season";
import type { LocalSeason } from "../../season/lib/types";
import { quickFillSquad } from "../../team-builder/lib/quick-fill";
import { draftToPlayers } from "../../team-builder/lib/to-players";
import { cardRows, nextSort, scorerRows, sortTeamRows, teamRows } from "./view";

const user = {
  id: "user-club",
  name: "Yıldızspor",
  shortName: "YLD",
  crest: DEFAULT_CREST,
  players: draftToPlayers(quickFillSquad(3), "user-club"),
};
const fresh = createDemoSeason(user, 42, "2026-12-01");
let played: LocalSeason = fresh;
for (let i = 0; i < 10; i++) played = playNextRound(played);

describe("scorerRows", () => {
  it("maç yoksa boş", () => {
    expect(scorerRows(fresh)).toEqual([]);
  });

  it("en fazla 20 satır, gole göre azalan, ad ve kulüp dolu", () => {
    const rows = scorerRows(played);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThanOrEqual(20);
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1]!.goals).toBeGreaterThanOrEqual(rows[i]!.goals);
    for (const r of rows) {
      expect(r.name).not.toBe("Bilinmeyen oyuncu");
      expect(r.isUser).toBe(r.club.isUser);
    }
  });

  it("eşit gol aynı sıra; madalya sıraya göre", () => {
    const rows = scorerRows(played);
    for (let i = 1; i < rows.length; i++) {
      if (rows[i]!.goals === rows[i - 1]!.goals) expect(rows[i]!.rank).toBe(rows[i - 1]!.rank);
      else expect(rows[i]!.rank).toBe(i + 1);
    }
    for (const r of rows) {
      const expected = r.rank === 1 ? "gold" : r.rank === 2 ? "silver" : r.rank === 3 ? "bronze" : null;
      expect(r.medal).toBe(expected);
    }
  });
});

describe("cardRows", () => {
  it("kırmızı önce, sonra sarı sıralı", () => {
    const rows = cardRows(played);
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1]!;
      const b = rows[i]!;
      expect(a.redCards > b.redCards || (a.redCards === b.redCards && a.yellowCards >= b.yellowCards)).toBe(true);
    }
  });

  it("kartları eşit olanlar aynı sırayı paylaşır", () => {
    const rows = cardRows(played);
    const same = (i: number) => rows[i]!.redCards === rows[i - 1]!.redCards && rows[i]!.yellowCards === rows[i - 1]!.yellowCards;
    expect(rows.some((_, i) => i > 0 && same(i))).toBe(true);
    expect(rows[0]?.rank).toBe(1);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i]!.rank).toBe(same(i) ? rows[i - 1]!.rank : i + 1);
    }
  });
});

describe("teamRows", () => {
  it("maç oynanmasa da 16 kulübü 0 ile listeler", () => {
    const rows = teamRows(fresh);
    expect(rows).toHaveLength(16);
    expect(rows.every((r) => r.goalsFor === 0 && r.winStreak === 0)).toBe(true);
  });

  it("toplam atılan gol = toplam yenilen gol", () => {
    const rows = teamRows(played);
    const sum = (k: "goalsFor" | "goalsAgainst") => rows.reduce((s, r) => s + r[k], 0);
    expect(sum("goalsFor")).toBe(sum("goalsAgainst"));
  });

  it("seçilen sütuna ve yöne göre sıralar", () => {
    const desc = teamRows(played, "cleanSheets", "desc");
    const asc = sortTeamRows(desc, "cleanSheets", "asc");
    expect(desc[0]!.cleanSheets).toBeGreaterThanOrEqual(desc[desc.length - 1]!.cleanSheets);
    expect(asc[0]!.cleanSheets).toBeLessThanOrEqual(asc[asc.length - 1]!.cleanSheets);
  });
});

describe("nextSort", () => {
  it("aynı sütunda yön değişir, yeni sütun azalan başlar", () => {
    expect(nextSort({ key: "goalsFor", direction: "desc" }, "goalsFor")).toEqual({ key: "goalsFor", direction: "asc" });
    expect(nextSort({ key: "goalsFor", direction: "asc" }, "goalsFor")).toEqual({ key: "goalsFor", direction: "desc" });
    expect(nextSort({ key: "goalsFor", direction: "asc" }, "winStreak")).toEqual({ key: "winStreak", direction: "desc" });
  });
});
