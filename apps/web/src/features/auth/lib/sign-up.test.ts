import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signUp } from "./actions";

vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/env", () => ({ supabaseEnv: { url: "http://127.0.0.1:54321", publishableKey: "sb_publishable_test" } }));
vi.mock("@/lib/supabase/server", () => ({ getSupabaseServerClient: vi.fn() }));

const values = { username: "Ali", password: "deneme123", confirmPassword: "deneme123" };
const rpc = vi.fn();
const authSignUp = vi.fn();

describe("kayıt (signUp)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    authSignUp.mockResolvedValue({ data: { user: { identities: [{}] }, session: null }, error: null });
    vi.mocked(createClient).mockReturnValue({ rpc, auth: { signUp: authSignUp, signOut: vi.fn() } } as never);
  });

  it("eski bir üyenin aldığı kullanıcı adını alan hatasıyla bildirir, hesap açmaya çalışmaz", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    await expect(signUp(values)).resolves.toEqual({ fields: { username: "Bu kullanıcı adı kullanılıyor." } });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("username_available", { p_username: "ali" });
    expect(authSignUp).not.toHaveBeenCalled();
  });

  it("boş kullanıcı adıyla başvuruyu açar", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    await expect(signUp(values)).resolves.toEqual({ destination: "/onay-bekleniyor" });
    expect(authSignUp).toHaveBeenCalledOnce();
  });

  it("kontrol çalışmazsa eski akışla devam eder", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } });
    await expect(signUp(values)).resolves.toEqual({ destination: "/onay-bekleniyor" });
    expect(authSignUp).toHaveBeenCalledOnce();
  });
});
