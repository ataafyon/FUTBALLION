import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { WorldForms } from "./WorldForms";

const { getAdminClient } = vi.hoisted(() => ({ getAdminClient: vi.fn() }));

vi.mock("../auth/lib/membership", () => ({ getAdminClient }));
vi.mock("../transfers/FairplayReviews", () => ({ FairplayReviews: () => null }));
vi.mock("./lib/actions", () => ({
  createWorld: vi.fn(),
  joinWorld: vi.fn(),
  leaveWaitlist: vi.fn(),
  loadWaitlist: async () => ({ entries: [] }),
}));

describe("Dünyalar sayfasındaki formlar", () => {
  it.each([
    { role: "oyuncu", admin: null },
    { role: "yönetici", admin: {} },
  ])("$role için dünya oluşturma formunu yetkiye göre gösterir", async ({ admin }) => {
    getAdminClient.mockResolvedValue(admin);
    const html = renderToStaticMarkup(await WorldForms());

    expect(html).toContain("Dünyaya katıl");
    expect(html).toContain('href="/kulup-kur"');
    expect(html.includes("Dünya oluştur")).toBe(admin !== null);
    expect(html.includes('name="name"')).toBe(admin !== null);
  });
});
