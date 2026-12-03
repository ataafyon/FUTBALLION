import { beforeEach, expect, it, vi } from "vitest";
import { submitIntervention } from "./submit-intervention";

const rpc = vi.fn();
vi.mock("../../lib/supabase/server", () => ({ getSupabaseServerClient: async () => ({ rpc }) }));

beforeEach(() => rpc.mockReset());

it("beklenmeyen hatada sen diliyle tekrar denemeyi söyler", async () => {
  rpc.mockResolvedValue({ error: { code: "XX000", message: "iç hata" } });
  expect(await submitIntervention("mac", "kulup", "jeton", {} as never)).toBe("Müdahale kaydedilemedi. Tekrar dene.");
});

it("kural hatalarında sunucunun mesajını gösterir, başarıda null döner", async () => {
  rpc.mockResolvedValueOnce({ error: { code: "P0001", message: "Devre arası bitti." } });
  expect(await submitIntervention("mac", "kulup", "jeton", {} as never)).toBe("Devre arası bitti.");
  rpc.mockResolvedValueOnce({ error: null });
  expect(await submitIntervention("mac", "kulup", "jeton", {} as never)).toBeNull();
});
