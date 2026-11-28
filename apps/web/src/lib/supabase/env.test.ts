import { describe, expect, it } from "vitest";
import { readSupabaseEnv } from "./env";

describe("Supabase ayarları", () => {
  it("iki değer de varsa okur ve sondaki / işaretini atar", () => {
    expect(
      readSupabaseEnv({
        NEXT_PUBLIC_SUPABASE_URL: "https://abcdefgh.supabase.co/",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_123",
      }),
    ).toEqual({ url: "https://abcdefgh.supabase.co", publishableKey: "sb_publishable_123" });
  });

  it("eksik veya hatalı ayarda null döner", () => {
    expect(readSupabaseEnv({})).toBeNull();
    expect(readSupabaseEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co" })).toBeNull();
    expect(
      readSupabaseEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://kotu-site.com", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "x" }),
    ).toBeNull();
  });

  it("gizli anahtar yanlışlıkla konursa durdurur", () => {
    expect(() =>
      readSupabaseEnv({
        NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_abc",
      }),
    ).toThrow(/Gizli/);
  });
});
