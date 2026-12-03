import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { createMatchdayStore } from "./supabase-store";

vi.mock("server-only", () => ({}));

const cutoff = "2026-12-01T18:00:00.000Z";

function rpcResponse(data: object | null) {
  return { maybeSingle: () => ({ overrideTypes: async () => ({ data, error: null }) }) };
}

describe("maç günü için seed okuma", () => {
  it("başlama zamanını RPC'ye gönderir ve saklanan seed'i kullanır", async () => {
    const row = {
      id: "match", league_id: "league", season: 1, round: 2, kickoff_at: cutoff,
      home_club_id: "home", away_club_id: "away", seed: 4_294_967_295, result: null,
    };
    const rpc = vi.fn(() => rpcResponse(row));
    const single = vi.fn(async () => ({ data: { kind: "league" }, error: null }));
    const eq = vi.fn(() => ({ single }));
    const from = vi.fn(() => ({ select: () => ({ eq }) }));
    const store = createMatchdayStore({ rpc, from } as unknown as SupabaseClient);

    await expect(store.nextDue(cutoff)).resolves.toEqual({
      id: "match", leagueId: "league", season: 1, round: 2, kickoffAt: cutoff,
      homeClubId: "home", awayClubId: "away", seed: row.seed, result: null,
      previous: undefined, homeChange: undefined, awayChange: undefined, friendly: false, knockout: false,
    });
    expect(rpc).toHaveBeenCalledWith("next_due_matchday_segment", { cutoff });
    expect(eq).toHaveBeenCalledWith("id", "match");
  });

  it("kupa turundaki maçı tarafsız sahada eleme maçı olarak işaretler", async () => {
    const row = {
      id: "kupa", league_id: "league", season: 1, round: 1, kickoff_at: cutoff,
      home_club_id: "home", away_club_id: "away", seed: 7, result: null,
    };
    const from = () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { kind: "cup" }, error: null }) }) }) });
    const store = createMatchdayStore({ rpc: () => rpcResponse(row), from } as unknown as SupabaseClient);
    await expect(store.nextDue(cutoff)).resolves.toMatchObject({ id: "kupa", friendly: false, knockout: true });
  });

  it("oynanacak maç yoksa null döndürür", async () => {
    const rpc = () => rpcResponse(null);
    const store = createMatchdayStore({ rpc } as unknown as SupabaseClient);

    await expect(store.nextDue(cutoff)).resolves.toBeNull();
  });

  it("maç sonunu parça yayınını denetleyen RPC ile kaydeder", async () => {
    const rpc = vi.fn(async () => ({ data: true, error: null }));
    const store = createMatchdayStore({ rpc } as unknown as SupabaseClient);
    const result = { homeTeamId: "home", awayTeamId: "away", homeGoals: 0, awayGoals: 0, events: [] };

    await expect(store.saveMatch("match", result, [])).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith("finish_segmented_matchday", {
      target_fixture: "match", match_result: result, player_states: [],
    });
  });
});
