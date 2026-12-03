import { STARTING_ATTRIBUTES } from "@futballion/shared";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { ActionFeedback, TransferScreen } from "./TransferScreen";
import { bidOnListing, cancelListing, listPlayer } from "./lib/actions";
import { toMarket, type AuctionRow, type PlayerRow } from "./lib/market";

const { rpc, revalidatePath } = vi.hoisted(() => ({ rpc: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("../../lib/supabase/server", () => ({ getSupabaseServerClient: async () => ({ rpc }) }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const id = "12345678-1234-1234-1234-123456789abc";
const player: PlayerRow = {
  id, first_name: "Deniz", last_name: "Bozkır", age: 24, shirt_number: 8,
  position: "MF", attributes: STARTING_ATTRIBUTES,
};

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ error: null });
});

it("sunucudan gelen oyuncuyu, fiyatı ve kulüp bütçesini gösterir", () => {
  const auction: AuctionRow = {
    id, player, player_id: id, seller_club_id: "other", start_price: 100,
    ends_at: "2026-12-02T13:05:00Z", status: "open", leading: [{ club_id: "mine", amount: 1234 }],
    own: [{ amount: 1234 }],
  };
  const market = toMarket({ id: "mine", budget: 500_000 }, [auction], [], Date.parse("2026-12-02T13:00:00Z"));
  const html = renderToStaticMarkup(createElement(TransferScreen, { market }));
  expect(html).toContain('aria-label="Pazar"');
  expect(html).toContain("<td>Deniz Bozkır</td>");
  expect(html).toMatch(/<td[^>]*>50<\/td><td><span[^>]*>8<\/span><\/td>/);
  expect(html).toContain("1.234 AS");
  expect(html).toContain("498.766 AS");
  expect(html).toContain("0 sa 5 dk 0 sn");
  expect(html).toContain("Öndeyim");
});

it("kulüpsüz menajeri dünya sayfasına yönlendirir", () => {
  const html = renderToStaticMarkup(createElement(TransferScreen, { market: null }));
  expect(html).toContain("Transfer pazarı için bir dünyaya katıl.");
  expect(html).toContain('href="/dunya"');
});

it("teklif, satış ve iptali doğru RPC'ye gönderip sayfayı yeniler", async () => {
  const form = new FormData();
  form.set("auction", id);
  form.set("player", id);
  form.set("amount", "150");
  await bidOnListing(null, form);
  await listPlayer(null, form);
  await cancelListing(null, form);
  expect(rpc.mock.calls).toEqual([
    ["place_bid", { p_auction: id, p_amount: 150 }],
    ["list_player_for_sale", { p_player: id, p_start_price: 150 }],
    ["cancel_listing", { p_auction: id }],
  ]);
  expect(revalidatePath.mock.calls).toEqual([["/transfer"], ["/transfer"], ["/transfer"]]);
});

it("RPC hatasını değiştirmeden ekranda gösterir", async () => {
  const message = "En düşük teklif tutarı 200.";
  rpc.mockResolvedValueOnce({ error: { message } });
  const form = new FormData();
  form.set("auction", id);
  form.set("amount", "150");
  const feedback = await bidOnListing(null, form);
  expect(renderToStaticMarkup(createElement(ActionFeedback, { feedback }))).toBe(`<p role="alert">${message}</p>`);
  expect(revalidatePath).not.toHaveBeenCalled();
});
