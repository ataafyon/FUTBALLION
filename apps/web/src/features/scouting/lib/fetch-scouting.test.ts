import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../lib/supabase/database.types";
import { fetchScoutingReport, SCOUTING_SOURCES } from "./fetch-scouting";

type Call = { table: string; select?: string; filters: string[] };

/** Zincirlenebilir sahte Supabase istemcisi: hangi tablonun, hangi sütunlarla okunduğunu kaydeder. */
function fakeClient(data: Record<string, unknown>) {
  const calls: Call[] = [];
  const client = {
    from(table: string) {
      const call: Call = { table, filters: [] };
      calls.push(call);
      const result = () => {
        // Kulüp sorgusu iki kez yapılır: önce kullanıcının kulübü (tek satır), sonra ligdeki kulüpler.
        if (table === "clubs" && call.filters.some((f) => f.startsWith("manager_id"))) return { data: data.myClub, error: null };
        return { data: data[table] ?? [], error: null };
      };
      const builder: Record<string, unknown> = {
        select(columns: string) {
          call.select = columns;
          return builder;
        },
        eq: (col: string, v: unknown) => (call.filters.push(`${col}=${String(v)}`), builder),
        gt: (col: string, v: unknown) => (call.filters.push(`${col}>${String(v)}`), builder),
        order: () => builder,
        limit: () => builder,
        maybeSingle: () => Promise.resolve(result()),
        then: (resolve: (v: unknown) => unknown) => resolve(result()),
      };
      return builder;
    },
  };
  return { client: client as unknown as SupabaseClient<Database>, calls };
}

const crest = { type: "uploaded", url: "data:image/png;base64,AA==" };
const row = (id: string, round: number, home: string, away: string, result: unknown = null) => ({
  id, league_id: "lig", season: 2, round, kickoff_at: `2026-12-0${round}T18:00:00Z`, home_club_id: home, away_club_id: away, result,
});

const DATA = {
  myClub: { id: "biz", league_id: "lig", worlds: { season_number: 2 } },
  member_fixtures: [
    row("m1", 1, "rakip", "x", { homeTeamId: "rakip", awayTeamId: "x", homeGoals: 2, awayGoals: 1, events: [], lineups: { home: { formation: "4-3-3", playerIds: [] } } }),
    row("m2", 2, "biz", "rakip"),
  ],
  clubs: ["biz", "rakip", "x"].map((id) => ({ id, name: `${id} SK`, short_name: id.toUpperCase(), crest })),
  players: [{ id: "p1", first_name: "Ali", last_name: "Er", suspension_matches: 1 }],
};

describe("fetchScoutingReport", () => {
  it("sıradaki rakibin raporunu üretir", async () => {
    const { client } = fakeClient(DATA);
    const report = await fetchScoutingReport(client, "kullanici");
    expect(report?.opponent.id).toBe("rakip");
    expect(report?.recent).toHaveLength(1);
    expect(report?.formations).toEqual([{ formation: "4-3-3", count: 1 }]);
    expect(report?.suspended).toEqual([{ id: "p1", name: "Ali Er", matches: 1 }]);
  });

  it("taktik, antrenman ve ham fikstür tablolarını hiç okumaz", async () => {
    const { client, calls } = fakeClient(DATA);
    await fetchScoutingReport(client, "kullanici");
    const tables = calls.map((c) => c.table);
    expect(tables).not.toContain("tactics");
    expect(tables).not.toContain("training_plans");
    expect(tables).not.toContain("training_progress");
    expect(tables).not.toContain("fixtures");
    for (const t of tables) expect(SCOUTING_SOURCES).toContain(t);
  });

  it("rakip oyuncularından sadece ad ve ceza okunur (kondisyon, sakatlık, özellik yok)", async () => {
    const { client, calls } = fakeClient(DATA);
    await fetchScoutingReport(client, "kullanici");
    const players = calls.find((c) => c.table === "players")!;
    expect(players.select).toBe("id, first_name, last_name, suspension_matches");
    expect(players.filters).toEqual(["club_id=rakip", "suspension_matches>0"]);
  });

  it("kulübü yoksa veya sıradaki maç yoksa null", async () => {
    expect(await fetchScoutingReport(fakeClient({ ...DATA, myClub: null }).client, "k")).toBeNull();
    expect(await fetchScoutingReport(fakeClient({ ...DATA, member_fixtures: [] }).client, "k")).toBeNull();
  });
});
