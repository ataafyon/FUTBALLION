import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { getSupabaseServerClient } from "../../../../lib/supabase/server";
import ClubProfilePage from "./page";

vi.mock("server-only", () => ({}));
vi.mock("../../../../lib/supabase/server", () => ({ getSupabaseServerClient: vi.fn() }));

it("ziyaret edilen kulübün kupa dolabında boş durumu gösterir", async () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const clubs = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({
      data: { id, name: "Kuzey Yeli", crest: { type: "uploaded", url: "data:image/png;base64,AAAA" } },
      error: null,
    }),
  };
  const trophies = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn(),
  };
  trophies.order.mockReturnValueOnce(trophies).mockReturnValueOnce(trophies)
    .mockResolvedValueOnce({ data: [], error: null });
  const from = vi.fn().mockReturnValueOnce(clubs).mockReturnValueOnce(trophies);
  vi.mocked(getSupabaseServerClient).mockResolvedValue(
    { from } as unknown as Awaited<ReturnType<typeof getSupabaseServerClient>>,
  );

  const html = renderToStaticMarkup(await ClubProfilePage({ params: Promise.resolve({ id }) }));

  expect(from.mock.calls).toEqual([["clubs"], ["club_trophies"]]);
  expect(clubs.eq).toHaveBeenCalledWith("id", id);
  expect(trophies.eq.mock.calls).toEqual([["club_id", id], ["kind", "cup"]]);
  expect(html).toContain("Kuzey Yeli");
  expect(html).toContain("Henüz kupa yok");
});
