import { expect, it, vi } from "vitest";
import { createMatchState, simulateHalf } from "@futballion/engine";
import { POST } from "./route";
import type { DueMatch, MatchdayStore } from "../../../../../features/server-matchday/lib/run";

const dependencies = vi.hoisted(() => ({ store: vi.fn(), member: vi.fn() }));
vi.mock("../../../../../lib/supabase/server", () => ({ getSupabaseServerClient: dependencies.member }));
vi.mock("../../../../../lib/supabase/admin", () => ({ getSupabaseAdminClient: () => ({}) }));
vi.mock("../../../../../features/server-matchday/lib/supabase-store", () => ({ createMatchdayStore: dependencies.store }));

it("süreden önce hesaplamaz ve ikinci yarıyı bir kez kaydeder", async () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const home = { team: { id: "home", name: "Kuzeyova", lineup: [] } };
  const away = { team: { id: "away", name: "Aytepesi", lineup: [] } };
  const first = simulateHalf(createMatchState(home, away, 42));
  const squad = { isBot: false, players: [] };
  const fixture: DueMatch = {
    id, homeClubId: "home", awayClubId: "away", leagueId: "league", season: 1, round: 1,
    seed: 42, kickoffAt: new Date(0).toISOString(), result: null, twoHalves: true,
    previous: { state: first.nextState, events: first.events, home: squad, away: squad },
  };
  let due = false;
  let started = false;
  const saveSegment = vi.fn<MatchdayStore["saveSegment"]>(async () => { started = true; return true; });
  const store: MatchdayStore = {
    nextDue: async (_cutoff, target) => due && !started && target === id ? fixture : null,
    loadClub: vi.fn(),
    saveSegment,
    secondHalfStarted: async () => started,
    saveMatch: vi.fn(),
  };
  dependencies.member.mockResolvedValue({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id } }) }) }) }),
  });
  dependencies.store.mockReturnValue(store);
  const call = async () => (await POST(new Request("https://example.test", { method: "POST" }),
    { params: Promise.resolve({ id }) })).json();

  expect(await call()).toEqual({ started: false });
  expect(saveSegment).not.toHaveBeenCalled();
  due = true;
  expect(await call()).toEqual({ started: true });
  expect(await call()).toEqual({ started: true });
  expect(saveSegment).toHaveBeenCalledOnce();
  expect(saveSegment.mock.calls[0]?.slice(0, 2)).toEqual([id, 2]);
});
