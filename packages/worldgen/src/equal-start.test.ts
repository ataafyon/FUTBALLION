// "Herkes eşit başlar" kuralının kilidi (GAME_DESIGN §0, §2, §4, §10, §12).
// Bu testlerden biri kırmızıysa, botlar ile insan menajerler artık eşit başlamıyor demektir.
import { ECONOMY_BALANCE } from "@futballion/economy";
import {
  FACILITY_MIN_LEVEL,
  FACILITY_TYPES,
  MIN_GOALKEEPERS_AT_CREATION,
  PLAYER_MAX_AGE,
  PLAYER_MIN_AGE,
  roleLine,
  SQUAD_SIZE_AT_CREATION,
  STARTING_ATTRIBUTE,
  STARTING_ATTRIBUTES,
} from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { generateBotClub, generateWorldBots } from "./index";

const STARTING_BUDGET = ECONOMY_BALANCE.startingBudget;
const LEAGUE_IDS = ["league-1", "league-2", "league-3"];
const SEEDS = [1, 42, 2026, 987_654_321];

function worldBots(seed: number) {
  return generateWorldBots({ worldId: `world-${seed}`, leagueIds: LEAGUE_IDS, seed, startingBudget: STARTING_BUDGET });
}

describe("bot kulüpler eşit başlar", () => {
  it.each(SEEDS)("seed %i: her bot kulübü kurallara uygun ve diğerleriyle aynı", (seed) => {
    const { clubs, players } = worldBots(seed);
    const facilityLevels = Object.fromEntries(FACILITY_TYPES.map((type) => [
      type, { level: FACILITY_MIN_LEVEL, upgradeCompletesAt: null },
    ]));

    for (const club of clubs) {
      expect(club.budget).toBe(STARTING_BUDGET);
      expect(club.managerId).toBeNull();
      expect(club.facilities).toEqual(facilityLevels);

      const squad = players.filter((player) => player.clubId === club.id);
      expect(squad).toHaveLength(SQUAD_SIZE_AT_CREATION);
      expect(squad.filter((player) => player.role === "GK").length)
        .toBeGreaterThanOrEqual(MIN_GOALKEEPERS_AT_CREATION);

      for (const player of squad) {
        expect(player.position).toBe(roleLine(player.role));
        expect(player.age).toBeGreaterThanOrEqual(PLAYER_MIN_AGE);
        expect(player.age).toBeLessThanOrEqual(PLAYER_MAX_AGE);
        expect(Object.keys(player.attributes).sort()).toEqual(Object.keys(STARTING_ATTRIBUTES).sort());
        expect(Object.values(player.attributes).every((value) => value === STARTING_ATTRIBUTE)).toBe(true);
        // Durum alanları da herkes için aynı başlar: bir bot dinç veya morali yüksek başlamaz.
        expect(player).toMatchObject({
          condition: 100, morale: 70, injury: null, suspensionMatches: 0, yellowCards: 0,
        });
      }
    }
  });

  it("bir botun özelliklerini değiştirmek diğer botları ve ortak sabiti etkilemez", () => {
    const { players } = worldBots(7);
    players[0]!.attributes.finishing = 99;
    expect(players[1]!.attributes.finishing).toBe(STARTING_ATTRIBUTE);
    expect(STARTING_ATTRIBUTES.finishing).toBe(STARTING_ATTRIBUTE);
    expect(worldBots(7).players[0]!.attributes.finishing).toBe(STARTING_ATTRIBUTE);
  });
});

// --- İnsan menajer: sunucudaki join_world fonksiyonu ---
// Migration'lar metin olarak okunur. join_world'ü tanımlayan EN SON dosya geçerli olandır.
const migrations = import.meta.glob("../../../supabase/migrations/*.sql", {
  query: "?raw", import: "default", eager: true,
});

function latestFunctionSql(name: string): { file: string; sql: string } | undefined {
  const files = Object.keys(migrations).sort();
  for (const file of files.reverse()) {
    const text = migrations[file]!;
    const start = text.search(new RegExp(`create (or replace )?function public\\.${name}\\(`));
    if (start === -1) continue;
    const end = text.indexOf("\n$$;", start);
    return { file, sql: text.slice(start, end) };
  }
  return undefined;
}

// join_world kulübü kendisi kurabilir ya da (sezon başı katılım, #201) assign_world_club'a devredebilir.
// İkisinin en son sürümleri birlikte kontrol edilir.
function latestJoinWorldSql(): { file: string; sql: string } {
  const join = latestFunctionSql("join_world");
  if (!join) throw new Error("join_world fonksiyonu hiçbir migration dosyasında bulunamadı.");
  const assign = join.sql.includes("public.assign_world_club(") ? latestFunctionSql("assign_world_club") : undefined;
  return { file: join.file, sql: assign ? `${join.sql}\n${assign.sql}` : join.sql };
}

function capture(sql: string, pattern: RegExp, label: string): string {
  const match = sql.match(pattern);
  if (!match?.[1]) throw new Error(`join_world içinde ${label} bulunamadı.`);
  return match[1];
}

describe("insan menajer botlarla aynı başlar (join_world SQL)", () => {
  const { file, sql } = latestJoinWorldSql();

  it("migration dosyaları okunabiliyor", () => {
    expect(Object.keys(migrations).length).toBeGreaterThan(0);
    expect(file).toMatch(/\d{14}_[a-z0-9_]+\.sql$/);
  });

  it("başlangıç bütçesi ekonomideki bütçeyle ve botların bütçesiyle aynı", () => {
    const budget = Number(capture(sql, /v_budget constant bigint := (\d+);/, "v_budget"));
    expect(budget).toBe(STARTING_BUDGET);
    const bot = generateBotClub({ id: "bot", worldId: "w", leagueId: "l", seed: 1, startingBudget: STARTING_BUDGET });
    expect(bot.club.budget).toBe(budget);
  });

  it("başlangıç özellikleri STARTING_ATTRIBUTES ile aynı (hepsi 50)", () => {
    const attributes: unknown = JSON.parse(capture(sql, /v_attributes constant jsonb := '([^']+)'/, "v_attributes"));
    expect(attributes).toEqual({ ...STARTING_ATTRIBUTES });
  });

  it("tesisler botlarınkiyle aynı: hepsi seviye 1, inşaat yok", () => {
    const facilities: unknown = JSON.parse(capture(sql, /v_facilities constant jsonb := '([^']+)'/, "v_facilities"));
    const bot = generateBotClub({ id: "bot", worldId: "w", leagueId: "l", seed: 1, startingBudget: STARTING_BUDGET });
    expect(facilities).toEqual(bot.club.facilities);
    expect(Object.keys(facilities as object).sort()).toEqual([...FACILITY_TYPES].sort());
  });

  it("kadro kuralları ortak sabitlerle aynı: 25 oyuncu, en az 2 kaleci, yaş 17–34", () => {
    expect(Number(capture(sql, /jsonb_array_length\(p_players\) <> (\d+)/, "kadro sayısı")))
      .toBe(SQUAD_SIZE_AT_CREATION);
    expect(Number(capture(sql, /v_goalkeepers < (\d+)/, "kaleci sınırı"))).toBe(MIN_GOALKEEPERS_AT_CREATION);

    const ageRule = new RegExp(capture(sql, /v_player->>'age' ~ '([^']+)'/, "yaş kuralı"));
    const allowedAges = Array.from({ length: 100 }, (_, age) => age).filter((age) => ageRule.test(String(age)));
    expect(allowedAges).toEqual(Array.from(
      { length: PLAYER_MAX_AGE - PLAYER_MIN_AGE + 1 },
      (_, index) => PLAYER_MIN_AGE + index,
    ));
  });

  it("insan menajer boş bot kulübü olan en alt açık ligde bir botun yerine geçer", () => {
    expect(sql).toMatch(/public\.world_open_league\(v_world\)/);
    expect(sql).toMatch(/manager_id is null/);
    const openLeague = latestFunctionSql("world_open_league")!.sql;
    expect(openLeague).toMatch(/l\.active/);
    expect(openLeague).toMatch(/c\.manager_id is null/);
    expect(openLeague).toMatch(/order by l\.tier desc/);
  });
});
