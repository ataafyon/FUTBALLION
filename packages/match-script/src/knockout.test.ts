import { describe, expect, it } from "vitest";
import { knockoutScore, shootoutKicks } from "./knockout";

describe("penaltı atışları", () => {
  it("her atıştan sonraki skoru ve tarafı yazar", () => {
    const kicks = shootoutKicks({
      homeTeamId: "ev",
      shootout: {
        home: 2, away: 1,
        kicks: [
          { teamId: "ev", playerId: "e1", scored: true },
          { teamId: "dep", playerId: "d1", scored: false },
          { teamId: "ev", playerId: "e2", scored: true },
          { teamId: "dep", playerId: "d2", scored: true },
        ],
      },
    });
    expect(kicks.map(({ side, home, away }) => [side, home, away])).toEqual([
      ["home", 1, 0], ["away", 1, 0], ["home", 2, 0], ["away", 2, 1],
    ]);
    expect(kicks[1]).toMatchObject({ playerId: "d1", scored: false });
  });

  it("penaltı atışı yoksa boş liste verir", () => {
    expect(shootoutKicks({ homeTeamId: "ev" })).toEqual([]);
  });
});

describe("eleme maçı skoru", () => {
  it("normal süre, uzatma ve penaltıları yazar", () => {
    expect(knockoutScore({ home: 2, away: 1 }, false)).toBe("2–1");
    expect(knockoutScore({ home: 1, away: 1 }, true)).toBe("1–1 (uzt.)");
    expect(knockoutScore({ home: 1, away: 1 }, true, { home: 4, away: 3 })).toBe("1–1 (uzt.) · pen. 4–3");
  });
});
