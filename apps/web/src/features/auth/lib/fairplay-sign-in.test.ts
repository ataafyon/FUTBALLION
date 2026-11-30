import { beforeEach, describe, expect, it, vi } from "vitest";
import { signIn } from "./actions";
import { recordFairplaySession } from "./fairplay-session";
import { signInWithFairplay } from "./fairplay-sign-in";

vi.mock("./actions", () => ({ signIn: vi.fn() }));
vi.mock("./fairplay-session", () => ({ recordFairplaySession: vi.fn() }));
vi.mock("../../../lib/supabase/server", () => ({
  getSupabaseServerClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "manager" } } }) },
  }),
}));

describe("girişte adil oyun özeti", () => {
  beforeEach(() => vi.resetAllMocks());

  it("onaylı girişten sonra özeti doğrulanmış menajer için kaydeder", async () => {
    const result = { destination: "/kulup-kur" } as const;
    vi.mocked(signIn).mockResolvedValue(result);
    vi.mocked(recordFairplaySession).mockResolvedValue("device-hash");
    await expect(signInWithFairplay("menajer", "sifre")).resolves.toEqual(result);
    expect(recordFairplaySession).toHaveBeenCalledExactlyOnceWith("manager");
  });

  it("reddedilen girişte özet kaydetmez", async () => {
    const result = { error: "Üyeliğin henüz onaylanmadı." };
    vi.mocked(signIn).mockResolvedValue(result);
    await expect(signInWithFairplay("menajer", "sifre")).resolves.toEqual(result);
    expect(recordFairplaySession).not.toHaveBeenCalled();
  });
});
