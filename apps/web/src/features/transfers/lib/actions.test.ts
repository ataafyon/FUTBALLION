import { expect, it, vi } from "vitest";
import { bidOnListing } from "./actions";

vi.mock("../../../lib/supabase/server", () => ({ getSupabaseServerClient: async () => null }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

it("sunucu bağlantısı yoksa sen diliyle giriş ister", async () => {
  const form = new FormData();
  form.set("auction", "00000000-0000-4000-8000-000000000001");
  form.set("amount", "100");
  expect(await bidOnListing(null, form)).toEqual({ error: "Transfer için giriş yapmalısın." });
});
