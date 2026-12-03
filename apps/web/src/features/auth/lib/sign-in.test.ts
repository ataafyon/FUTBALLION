import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { signIn } from "./actions";

vi.mock("@/lib/supabase/env", () => ({ supabaseEnv: { url: "http://127.0.0.1:54321", publishableKey: "sb_publishable_test" } }));
vi.mock("@/lib/supabase/server", () => ({ getSupabaseServerClient: vi.fn() }));

function client(profile: { approval_status: string; is_admin: boolean }, club: { id: string } | null) {
  const query = (data: unknown) => {
    const chain = { select: () => chain, eq: () => chain, limit: () => chain, maybeSingle: async () => ({ data, error: null }) };
    return chain;
  };
  return {
    auth: {
      signInWithPassword: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } }, error: null }),
      signOut: vi.fn(),
    },
    from: vi.fn((table: string) => query(table === "profiles" ? profile : club)),
  };
}

describe("giriş (signIn)", () => {
  beforeEach(() => vi.resetAllMocks());

  it("yöneticiyi doğrudan üyelik başvurularına gönderir", async () => {
    const supabase = client({ approval_status: "approved", is_admin: true }, null);
    vi.mocked(getSupabaseServerClient).mockResolvedValue(supabase as never);
    await expect(signIn("fbadmin", "deneme123")).resolves.toEqual({ destination: "/yonetim/uyeler" });
    expect(supabase.from).not.toHaveBeenCalledWith("clubs");
  });

  it("kulübü olmayan menajeri kulüp kurmaya, olanı kulübüne gönderir", async () => {
    vi.mocked(getSupabaseServerClient).mockResolvedValue(client({ approval_status: "approved", is_admin: false }, null) as never);
    await expect(signIn("menajer", "deneme123")).resolves.toEqual({ destination: "/kulup-kur" });
    vi.mocked(getSupabaseServerClient).mockResolvedValue(client({ approval_status: "approved", is_admin: false }, { id: "c1" }) as never);
    await expect(signIn("menajer", "deneme123")).resolves.toEqual({ destination: "/kulup" });
  });
});
