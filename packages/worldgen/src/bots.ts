import {
  CLUBS_PER_LEAGUE,
  FACILITY_MIN_LEVEL,
  FACILITY_TYPES,
  PLAYER_MAX_AGE,
  PLAYER_MIN_AGE,
  roleLine,
  SQUAD_SIZE_AT_CREATION,
  STARTING_ATTRIBUTES,
  type Club,
  type CrestPattern,
  type CrestShape,
  type CrestSymbol,
  type DesignedCrest,
  type KitColors,
  type Player,
  type Role,
} from "@futballion/shared";
import { createPlayerNames, pickClubName } from "./names";
import { createRng } from "./rng";

interface BotClubOptions {
  id: string;
  worldId: string;
  leagueId: string;
  seed: number;
  usedNames?: Iterable<string>;
  startingBudget: number;
}

interface WorldBotsOptions {
  worldId: string;
  leagueIds: readonly string[];
  seed: number;
  startingBudget: number;
  /** Dünyada zaten kullanılan kulüp adları (sonradan eklenen lig için). */
  usedNames?: Iterable<string>;
  /** Geçici kulüp kimliklerinin öneki; aynı dünyada eklenen her lig için farklı olmalı. */
  idPrefix?: string;
}

const SHAPES: readonly CrestShape[] = ["shield", "round", "diamond", "hexagon", "classic"];
const PATTERNS: readonly CrestPattern[] = ["solid", "stripes", "hoops", "diagonal", "halves", "chevron"];
const SYMBOLS: readonly CrestSymbol[] = [
  "none", "lion", "eagle", "wolf", "bull", "star", "crown", "ball", "anchor", "lightning",
];
const DARK_COLORS = [
  "#172554", "#7f1d1d", "#14532d", "#581c87", "#164e63", "#713f12", "#831843", "#1f2937",
];
const LIGHT_COLORS = [
  "#ffffff", "#fef3c7", "#bae6fd", "#fecaca", "#bbf7d0", "#e9d5ff", "#fed7aa", "#fbcfe8",
];
const COLORS = [...DARK_COLORS, ...LIGHT_COLORS];
const ROLE_COUNTS: readonly (readonly [Role, number])[] = [
  ["GK", 2], ["CB", 4], ["LB", 2], ["RB", 2],
  ["DM", 2], ["CM", 3], ["LM", 1], ["RM", 1], ["AM", 2],
  ["LW", 1], ["RW", 1], ["ST", 4],
];
const SQUAD_ROLES = ROLE_COUNTS.flatMap(([role, count]) =>
  Array.from({ length: count }, () => role),
);

function pick<T>(rng: () => number, values: readonly T[]): T {
  return values[Math.floor(rng() * values.length)]!;
}

function draw<T>(rng: () => number, values: T[]): T {
  return values.splice(Math.floor(rng() * values.length), 1)[0]!;
}

export function generateBotClub({
  id, worldId, leagueId, seed, usedNames = [], startingBudget,
}: BotClubOptions): { club: Club; players: Player[] } {
  const rng = createRng(seed);
  const name = pickClubName(rng, usedNames);
  const shortName = name.slice(0, 3).toLocaleUpperCase("tr-TR");
  const primaryColor = pick(rng, COLORS);
  const secondaryColor = pick(rng, COLORS.filter((color) => color !== primaryColor));
  const crest: DesignedCrest = {
    type: "designed",
    shape: pick(rng, SHAPES),
    pattern: pick(rng, PATTERNS),
    symbol: pick(rng, SYMBOLS),
    primaryColor,
    secondaryColor,
    // Simge ve çerçeve, zemin ve desenden farklı renkte olmalı; yoksa görünmez.
    accentColor: pick(rng, COLORS.filter((color) => color !== primaryColor && color !== secondaryColor)),
    text: shortName,
  };
  const awayColors = DARK_COLORS.includes(primaryColor) ? LIGHT_COLORS : DARK_COLORS;
  const away: KitColors = {
    primary: pick(rng, awayColors.filter((color) => color !== secondaryColor)),
    secondary: primaryColor,
  };
  const facilities = Object.fromEntries(FACILITY_TYPES.map((type) => [
    type, { level: FACILITY_MIN_LEVEL, upgradeCompletesAt: null },
  ])) as Club["facilities"];
  const club: Club = {
    id, worldId, leagueId, name, shortName, crest, facilities,
    kits: { home: { primary: primaryColor, secondary: secondaryColor }, away },
    managerId: null,
    budget: startingBudget,
  };

  const names = createPlayerNames();
  const shirtNumbers = Array.from({ length: SQUAD_SIZE_AT_CREATION }, (_, index) => index + 1);
  const players = SQUAD_ROLES.map((role, index): Player => ({
    ...draw(rng, names),
    id: `${id}-p${index + 1}`,
    clubId: id,
    position: roleLine(role),
    role,
    age: PLAYER_MIN_AGE + Math.floor(rng() * (PLAYER_MAX_AGE - PLAYER_MIN_AGE + 1)),
    shirtNumber: draw(rng, shirtNumbers),
    appearance: {
      skinTone: Math.floor(rng() * 6),
      hairStyle: Math.floor(rng() * 8),
      hairColor: Math.floor(rng() * 6),
      face: Math.floor(rng() * 6),
    },
    attributes: { ...STARTING_ATTRIBUTES },
    condition: 100,
    morale: 70,
    injury: null,
    suspensionMatches: 0,
    yellowCards: 0,
    // 0 maaş: GAME_DESIGN §12 tablosundaki yaşa göre varsayılan maaş ödenir.
    salary: 0,
    contractYears: 3,
  }));
  return { club, players };
}

export function generateWorldBots({
  worldId, leagueIds, seed, startingBudget, usedNames: existingNames = [], idPrefix = `${worldId}-bot`,
}: WorldBotsOptions): { clubs: Club[]; players: Player[] } {
  if (leagueIds.length === 0 || new Set(leagueIds).size !== leagueIds.length) {
    throw new Error("En az bir lig kimliği gerekli ve kimlikler farklı olmalı.");
  }

  const rng = createRng(seed);
  const usedNames = new Set<string>(existingNames);
  const clubs: Club[] = [];
  const players: Player[] = [];
  for (const leagueId of leagueIds) {
    for (let index = 0; index < CLUBS_PER_LEAGUE; index++) {
      const bot = generateBotClub({
        id: `${idPrefix}-${clubs.length + 1}`,
        worldId,
        leagueId,
        seed: Math.floor(rng() * 0x100000000),
        usedNames,
        startingBudget,
      });
      usedNames.add(bot.club.name);
      clubs.push(bot.club);
      players.push(...bot.players);
    }
  }
  return { clubs, players };
}
