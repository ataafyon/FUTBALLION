import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const calls: [string, unknown[]][] = [];
const query = new Proxy({}, {
  get(_target, method: string) {
    if (method === "maybeSingle") return async () => ({ data: { id: "oldest-club" }, error: null });
    return (...args: unknown[]) => {
      calls.push([method, args]);
      return query;
    };
  },
});

vi.mock("@/lib/supabase/server", () => ({
  getSupabaseServerClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "manager" } }, error: null }) },
    from: (table: string) => {
      calls.push(["from", [table]]);
      return query;
    },
  }),
}));

describe("taktik ekranının kulübü", () => {
  it("diğer ekranlar gibi en eski üyeliği seçer (önce created_at, sonra id)", async () => {
    const { getManagedTacticsClub } = await import("./remote-session");
    const context = await getManagedTacticsClub();

    expect(context?.clubId).toBe("oldest-club");
    expect(calls).toEqual([
      ["from", ["clubs"]],
      ["select", ["id"]],
      ["eq", ["manager_id", "manager"]],
      ["order", ["created_at"]],
      ["order", ["id"]],
      ["limit", [1]],
    ]);
  });
});
