import { describe, expect, it } from "vitest";
import { generateWorldBots } from "./bots";
import { CLUB_SUFFIXES, CLUB_WORDS, pickClubName } from "./names";
import { createRng } from "./rng";

const shortName = (name: string) => name.slice(0, 3).toLocaleUpperCase("tr-TR");

describe("bot kulüp adları", () => {
  it("hiçbir iki kelime aynı 3 harfli kısa adı vermez", () => {
    expect(new Set(CLUB_WORDS.map(shortName)).size).toBe(CLUB_WORDS.length);
  });

  it("üretilen ad 24 karakteri aşmaz ve her kelimeye en az bir ek uyar", () => {
    for (const word of CLUB_WORDS) {
      expect(CLUB_SUFFIXES.some((suffix) => [...(word + suffix)].length <= 24)).toBe(true);
    }
    const rng = createRng(7);
    for (let i = 0; i < 2000; i++) {
      expect([...pickClubName(rng, [])].length).toBeLessThanOrEqual(24);
    }
  });

  it("bir dünyadaki 48 bot kulübün kısa adları birbirinden farklı", () => {
    for (let seed = 1; seed <= 5; seed++) {
      const { clubs } = generateWorldBots({
        worldId: "world", leagueIds: ["league-1", "league-2", "league-3"], seed, startingBudget: 500,
      });
      expect(new Set(clubs.map((club) => club.shortName)).size).toBe(48);
    }
  }, 30_000);
});
