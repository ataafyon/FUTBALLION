import { describe, expect, it, vi } from "vitest";
import { broadcastStartMs } from "./load-live-match";

vi.mock("server-only", () => ({}));
vi.mock("../../lib/supabase/admin", () => ({ getSupabaseAdminClient: vi.fn() }));
vi.mock("../../lib/supabase/server", () => ({ getSupabaseServerClient: vi.fn() }));

const kickoffAt = "2026-12-10T18:00:00Z";
const kickoff = Date.parse(kickoffAt);

describe("canlı yayın başlangıcı", () => {
  it("maç henüz oynanmadıysa başlama saatinden başlar", () => {
    expect(broadcastStartMs(kickoffAt, null)).toBe(kickoff);
  });

  it("maç başlama saatinden sonra oynandıysa oynandığı andan başlar", () => {
    expect(broadcastStartMs(kickoffAt, "2026-12-10T18:07:00Z")).toBe(kickoff + 7 * 60_000);
  });

  it("oynanma saati erken, aynı veya bozuksa başlama saatini kullanır", () => {
    expect(broadcastStartMs(kickoffAt, "2026-12-10T17:59:00Z")).toBe(kickoff);
    expect(broadcastStartMs(kickoffAt, kickoffAt)).toBe(kickoff);
    expect(broadcastStartMs(kickoffAt, "bozuk")).toBe(kickoff);
  });
});
