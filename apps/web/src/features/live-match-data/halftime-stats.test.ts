import type { MatchEvent } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { halftimeStats } from "./broadcast";

const event = (type: MatchEvent["type"], teamId: string, minute = 10): MatchEvent => ({ type, teamId, minute });

describe("devre arası istatistikleri", () => {
  it("olay yokken iki takım da sıfırdan başlar", () => {
    const empty = { goals: 0, shots: 0, corners: 0, cards: 0 };
    expect(halftimeStats([], "ev")).toEqual({ home: empty, away: empty });
  });

  it("gol, şut, korner ve kartları doğru takıma yazar", () => {
    const stats = halftimeStats([
      event("goal", "ev"), event("chance", "ev"), event("penalty_missed", "ev"), event("corner", "ev"),
      event("yellow", "ev"), event("goal", "dep"), event("corner", "dep"), event("corner", "dep"),
      event("red", "dep"), event("yellow", "dep"),
    ], "ev");
    expect(stats.home).toEqual({ goals: 1, shots: 3, corners: 1, cards: 1 });
    expect(stats.away).toEqual({ goals: 1, shots: 1, corners: 2, cards: 2 });
  });

  it("değişiklik, sakatlık ve serbest vuruşu saymaz", () => {
    const stats = halftimeStats([event("substitution", "ev"), event("injury", "ev"), event("free_kick", "ev")], "ev");
    expect(stats.home).toEqual({ goals: 0, shots: 0, corners: 0, cards: 0 });
  });
});
