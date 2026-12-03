import { expect, it, vi } from "vitest";
import { loadRemoteFacilities } from "./load-remote";

const { from, getUser } = vi.hoisted(() => ({ from: vi.fn(), getUser: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("../../../lib/supabase/server", () => ({
  getSupabaseServerClient: async () => ({ from, auth: { getUser } }),
}));

it("en eski kulübü seçer ve yalnızca açık ilanlardaki en yüksek teklifleri toplar", async () => {
  getUser.mockResolvedValue({ data: { user: { id: "manager" } }, error: null });
  const clubs = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({
      data: { id: "club", world_id: "world", budget: 500_000, facilities: { stadium: { level: 3 } } },
      error: null,
    }),
  };
  const auctions = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    overrideTypes: vi.fn().mockResolvedValue({ error: null, data: [
      { bids: [{ club_id: "club", amount: 90_000 }] },
      { bids: [{ club_id: "rival", amount: 120_000 }] },
      { bids: [] },
      { bids: [{ club_id: "club", amount: 80_000 }] },
    ] }),
  };
  from.mockImplementation((table: string) => table === "clubs" ? clubs : auctions);

  await expect(loadRemoteFacilities()).resolves.toMatchObject({
    budget: 500_000, blocked: 170_000, facilities: { stadium: { level: 3, upgradeCompletesAt: null } },
  });
  expect(clubs.eq).toHaveBeenCalledWith("manager_id", "manager");
  expect(clubs.order.mock.calls).toEqual([["created_at"], ["id"]]);
  expect(clubs.limit).toHaveBeenCalledWith(1);
  expect(auctions.eq.mock.calls).toEqual([["world_id", "world"], ["status", "open"]]);
  expect(auctions.order).toHaveBeenCalledWith("amount", { referencedTable: "bids", ascending: false });
  expect(auctions.limit).toHaveBeenCalledWith(1, { referencedTable: "bids" });
});
