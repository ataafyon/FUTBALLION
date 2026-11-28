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
    const store = createMatchdayStore({ rpc } as unknown as SupabaseClient);

    await expect(store.nextDue(cutoff)).resolves.toEqual({
      id: "match", leagueId: "league", season: 1, round: 2, kickoffAt: cutoff,
      homeClubId: "home", awayClubId: "away", seed: row.seed, result: null,
    });
    expect(rpc).toHaveBeenCalledWith("next_due_matchday_fixture", { cutoff });
  });

  it("oynanacak maç yoksa null döndürür", async () => {
    const rpc = () => rpcResponse(null);
    const store = createMatchdayStore({ rpc } as unknown as SupabaseClient);

    await expect(store.nextDue(cutoff)).resolves.toBeNull();
  });
});
