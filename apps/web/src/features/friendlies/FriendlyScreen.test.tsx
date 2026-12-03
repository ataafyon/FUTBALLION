import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { FriendlyScreen } from "./FriendlyScreen";
import { NotificationPanel } from "./NotificationPanel";
import { toOffer, type FriendlyState } from "./lib/types";

vi.mock("./lib/actions", () => ({
  checkFriendlySlot: vi.fn(), proposeFriendly: vi.fn(), respondFriendly: vi.fn(),
  withdrawFriendly: vi.fn(), markNotificationsRead: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const names = new Map([["a", "Mavi Dalga"], ["b", "Deneme Spor"]]);
const now = Date.parse("2026-12-02T09:00:00Z");
const row = {
  id: "o1", from_club: "b", to_club: "a", home_club: "b", kickoff_at: "2026-12-02T17:00:00Z",
  status: "pending", fixture_id: null,
};

it("saati geçmiş bekleyen teklifi süresi dolmuş sayar", () => {
  expect(toOffer(row, names, now).status).toBe("pending");
  expect(toOffer({ ...row, kickoff_at: "2026-12-02T09:04:00Z" }, names, now).status).toBe("expired");
  expect(toOffer(row, names, now).fromClub.name).toBe("Deneme Spor");
});

it("kulübü olmayana dünyaya katılmasını söyler", () => {
  const html = renderToStaticMarkup(createElement(FriendlyScreen, { state: null }));
  expect(html).toContain("Dostluk maçı için bir dünyaya katıl.");
});

it("gelen teklifte kabul/ret, gönderimde rakip ve saat seçilene kadar kapalı buton gösterir", () => {
  const state: FriendlyState = {
    club: { id: "a", name: "Mavi Dalga" },
    opponents: [{ id: "b", name: "Deneme Spor" }],
    incoming: [toOffer(row, names, now)],
    outgoing: [],
    matches: [{ id: "m1", kickoffAt: "2026-12-01T17:00:00Z", home: "Mavi Dalga", away: "Deneme Spor", score: "2 – 1" }],
    serverNow: new Date(now).toISOString(),
  };
  const html = renderToStaticMarkup(createElement(FriendlyScreen, { state }));
  expect(html).toContain(">Deneme Spor</option>");
  expect(html).toContain("Kabul et");
  expect(html).toContain("Reddet");
  expect(html).toContain("Ev sahibi Deneme Spor");
  expect(html).toMatch(/<button type="submit" class="[^"]*" disabled="">Teklif gönder/);
  expect(html).toMatch(/Mavi Dalga<\/span><strong[^>]*>2 – 1<\/strong><span[^>]*>Deneme Spor<\/span>/);
  expect(html).toContain('href="/mac/m1/canli"');
});

it("bildirim zili okunmamış sayısını gösterir", () => {
  const html = renderToStaticMarkup(createElement(NotificationPanel, {
    unread: 2,
    items: [{ id: "n1", kind: "friendly_offer", createdAt: "2026-12-02T08:00:00Z", unread: true, offer: toOffer(row, names, now) }],
  }));
  expect(html).toContain('aria-label="Bildirimler, 2 okunmamış"');
  expect(html).toContain(">2</span>");
});
