import {
  CLUBS_PER_LEAGUE,
  FACILITY_TYPES,
  PLAYER_MAX_AGE,
  PLAYER_MIN_AGE,
  SQUAD_SIZE_AT_CREATION,
  STARTING_ATTRIBUTES,
  type Role,
} from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { CLUB_NAME_BLOCKLIST, CLUB_WORDS, generateBotClub, generateWorldBots } from "./index";

const options = { id: "club", worldId: "world", leagueId: "league-1", seed: 42, startingBudget: 500 };
const expectedRoles: Record<Role, number> = {
  GK: 2, CB: 4, LB: 2, RB: 2, LWB: 0, RWB: 0, DM: 2,
  CM: 3, LM: 1, RM: 1, AM: 2, LW: 1, RW: 1, ST: 4,
};
const worldOptions = {
  worldId: options.worldId,
  leagueIds: ["league-1", "league-2", "league-3"],
  seed: options.seed,
  startingBudget: options.startingBudget,
};

describe("generateBotClub", () => {
  it("creates a complete squad with equal starting attributes", () => {
    const { players } = generateBotClub(options);
    expect(players).toHaveLength(SQUAD_SIZE_AT_CREATION);

    expect(new Set(players.map(({ firstName, lastName }) => `${firstName} ${lastName}`)).size)
      .toBe(SQUAD_SIZE_AT_CREATION);
    expect(players.map(({ shirtNumber }) => shirtNumber).sort((a, b) => a - b))
      .toEqual(Array.from({ length: SQUAD_SIZE_AT_CREATION }, (_, index) => index + 1));
    expect(new Set(players.map(({ attributes }) => attributes)).size).toBe(SQUAD_SIZE_AT_CREATION);

    for (const [index, player] of players.entries()) {
      expect(player.id).toBe(`${options.id}-p${index + 1}`);
      expect(player.clubId).toBe(options.id);
      expect(player.age).toBeGreaterThanOrEqual(PLAYER_MIN_AGE);
      expect(player.age).toBeLessThanOrEqual(PLAYER_MAX_AGE);
      expect(player.attributes).toEqual(STARTING_ATTRIBUTES);
      expect(Object.values(player.attributes).every((value) => value === 50)).toBe(true);
      expect(player.attributes).not.toBe(STARTING_ATTRIBUTES);
      expect(player).toMatchObject({
        condition: 100, morale: 70, injury: null, suspensionMatches: 0, yellowCards: 0,
        salary: 0, contractYears: 3,
      });
      const { skinTone, hairStyle, hairColor, face } = player.appearance;
      expect([skinTone, hairColor, face].every((index) => index >= 0 && index < 6)).toBe(true);
      expect(hairStyle).toBeGreaterThanOrEqual(0);
      expect(hairStyle).toBeLessThan(8);
    }
  });

  it("sets the bot's budget, crest, kits and facilities", () => {
    const { club } = generateBotClub(options);
    expect(club).toMatchObject({
      id: options.id, worldId: options.worldId, leagueId: options.leagueId,
      managerId: null, budget: options.startingBudget,
    });
    expect(club.shortName).toMatch(/^[A-ZÇĞİÖŞÜ]{3}$/u);
    expect(club.shortName).toBe(club.name.slice(0, 3).toLocaleUpperCase("tr-TR"));
    expect(club.crest.type).toBe("designed");
    if (club.crest.type !== "designed") throw new Error("Expected a designed crest.");
    const { primaryColor, secondaryColor, accentColor, text } = club.crest;
    for (const color of [primaryColor, secondaryColor, accentColor]) {
      expect(color).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(primaryColor).not.toBe(secondaryColor);
    expect(accentColor).not.toBe(primaryColor);
    expect(accentColor).not.toBe(secondaryColor);
    expect(text).toBe(club.shortName);
    expect(club.kits.home).toEqual({ primary: primaryColor, secondary: secondaryColor });
    expect(club.kits.away.primary).not.toBe(primaryColor);
    expect(Object.keys(club.facilities)).toHaveLength(FACILITY_TYPES.length);
    for (const type of FACILITY_TYPES) {
      expect(club.facilities[type]).toEqual({ level: 1, upgradeCompletesAt: null });
    }
  });

  it("repeats output for the same seed and excludes used names", () => {
    const first = generateBotClub(options);
    expect(generateBotClub(options)).toEqual(first);
    const usedNames = new Set([first.club.name.toLocaleLowerCase("tr-TR")]);
    expect(generateBotClub({ ...options, usedNames }).club.name).not.toBe(first.club.name);
    expect(usedNames.size).toBe(1);
  });
});

describe("generateWorldBots", () => {
  it("fills all three leagues with uniquely named clubs and complete squads", () => {
    const { clubs, players } = generateWorldBots(worldOptions);
    expect(clubs).toHaveLength(48);
    expect(new Set(clubs.map(({ id }) => id)).size).toBe(48);
    expect(new Set(clubs.map(({ name }) => name.toLocaleUpperCase("tr-TR"))).size).toBe(48);
    expect(players).toHaveLength(48 * SQUAD_SIZE_AT_CREATION);
    expect(new Set(players.map(({ id }) => id)).size).toBe(players.length);

    const blocked = CLUB_NAME_BLOCKLIST.map((name) => name.toLocaleUpperCase("tr-TR"));
    for (const club of clubs) {
      expect(blocked.some((name) => club.name.toLocaleUpperCase("tr-TR").includes(name))).toBe(false);
      const squad = players.filter(({ clubId }) => clubId === club.id);
      expect(squad).toHaveLength(SQUAD_SIZE_AT_CREATION);
      for (const [role, count] of Object.entries(expectedRoles)) {
        expect(squad.filter((player) => player.role === role)).toHaveLength(count);
      }
    }
    // Her kulüp farklı bir kelimeyle başlar ("Poyraz SK" ve "Poyrazspor" aynı dünyada olmaz)
    // ve logosunda simge her zaman görünür bir renktedir.
    const firstWords = clubs.map(({ name }) =>
      CLUB_WORDS.filter((w) => name.startsWith(w)).sort((a, b) => b.length - a.length)[0],
    );
    expect(firstWords.every(Boolean)).toBe(true);
    expect(new Set(firstWords).size).toBe(48);
    for (const { crest } of clubs) {
      if (crest.type !== "designed") throw new Error("Expected a designed crest.");
      expect(new Set([crest.primaryColor, crest.secondaryColor, crest.accentColor]).size).toBe(3);
    }
    for (const leagueId of worldOptions.leagueIds) {
      expect(clubs.filter((club) => club.leagueId === leagueId)).toHaveLength(CLUBS_PER_LEAGUE);
    }
  });

  it("repeats world generation for the same seed", () => {
    const first = generateWorldBots(worldOptions);
    expect(generateWorldBots(worldOptions)).toEqual(first);
    expect(generateWorldBots({ ...worldOptions, seed: worldOptions.seed + 1 }).clubs)
      .not.toEqual(first.clubs);
  });

  it("rejects an empty or duplicated league list", () => {
    expect(() => generateWorldBots({ ...worldOptions, leagueIds: [] })).toThrow("En az bir lig kimliği gerekli ve kimlikler farklı olmalı.");
    expect(() => generateWorldBots({ ...worldOptions, leagueIds: ["a", "a"] })).toThrow("En az bir lig kimliği gerekli ve kimlikler farklı olmalı.");
  });

  it("fills a later league without reusing names already in the world", () => {
    const first = generateWorldBots({ ...worldOptions, leagueIds: ["league-1"] });
    const later = generateWorldBots({
      ...worldOptions, leagueIds: ["league-2"], seed: 99,
      usedNames: first.clubs.map(({ name }) => name), idPrefix: "lig-2",
    });
    expect(later.clubs).toHaveLength(CLUBS_PER_LEAGUE);
    expect(later.clubs.every(({ id, leagueId }) => id.startsWith("lig-2-") && leagueId === "league-2")).toBe(true);
    const names = [...first.clubs, ...later.clubs].map(({ name }) => name.toLocaleLowerCase("tr"));
    expect(new Set(names).size).toBe(names.length);
  });

  it("keeps names unique beyond the 60 club words (many lower leagues)", () => {
    const leagueIds = Array.from({ length: 8 }, (_, index) => `league-${index + 1}`);
    const { clubs } = generateWorldBots({ ...worldOptions, leagueIds });
    expect(clubs).toHaveLength(8 * CLUBS_PER_LEAGUE);
    const names = clubs.map(({ name }) => name.toLocaleUpperCase("tr-TR"));
    expect(new Set(names).size).toBe(names.length);
  });
});
