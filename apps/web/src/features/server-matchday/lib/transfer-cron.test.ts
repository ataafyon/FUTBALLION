import { STARTING_ATTRIBUTES, type Player } from "@futballion/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import { runTransferCron, selectBotListings } from "./transfer-cron";

function squad(id: string, size: number) {
  const players: Player[] = Array.from({ length: size }, (_, index) => ({
    id: `${id}:${index}`, clubId: id, firstName: "Ayın", lastName: "Yelova",
    position: index < 2 ? "GK" : "MF", role: index < 2 ? "GK" : "CM",
    age: 24, shirtNumber: index + 1, attributes: { ...STARTING_ATTRIBUTES },
    appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 },
    condition: 100, morale: 70, injury: null, suspensionMatches: 0, yellowCards: 0,
    salary: 0, contractYears: 3,
  }));
  return { id, players };
}

it("bot adaylarını sabit tohumla seçer ve açık ilanları kadrodan düşer", () => {
  const clubs = [squad("a", 18), squad("b", 19), squad("c", 25),
    squad("d", 25), squad("e", 25), squad("f", 25)];
  const open = new Set(["b:3"]);
  const result = selectBotListings("dünya", "2026-12-02", clubs, open);
  expect(result).toHaveLength(3);
  expect(result.every(({ player_id, start_price }) => /^[c-f]:/.test(player_id) && start_price > 0)).toBe(true);
  expect(selectBotListings("dünya", "2026-12-02", [...clubs].reverse(), open)).toEqual(result);
});

it("sonuçlandırmayı çağırır ve hata olduğunda bot turunu denemeye devam eder", async () => {
  const error = new Error("Sonuçlandırma hatası");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const rpc = vi.fn((name: string) => name === "settle_auctions"
    ? Promise.resolve({ error })
    : { select: () => ({ overrideTypes: async () => ({ data: [], error: null }) }) });
  try {
    await expect(runTransferCron({ rpc } as unknown as SupabaseClient)).resolves.toBeUndefined();
    expect(rpc.mock.calls).toEqual([["settle_auctions"], ["pending_bot_listing_worlds"]]);
    expect(log).toHaveBeenCalledWith("Transferler sonuçlandırılamadı.", error);
  } finally {
    log.mockRestore();
  }
});
