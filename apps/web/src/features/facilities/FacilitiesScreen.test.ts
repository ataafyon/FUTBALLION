import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { FacilitiesScreen, FacilityError } from "./FacilitiesScreen";
import { startFacilityUpgrade } from "./lib/actions";
import { currentFacilities } from "./lib/current";

const { rpc, revalidatePath, loadManagedClub } = vi.hoisted(() => ({
  rpc: vi.fn(),
  revalidatePath: vi.fn(),
  loadManagedClub: vi.fn().mockResolvedValue({ id: "club" }),
}));

vi.mock("./campus/CampusView", () => ({ CampusView: () => null }));
vi.mock("./lib/load-remote", () => ({ loadManagedClub }));
vi.mock("../../lib/supabase/server", () => ({ getSupabaseServerClient: async () => ({ rpc }) }));
vi.mock("next/cache", () => ({ revalidatePath }));

it("sunucudaki bütçe ve tesisleri gösterir, akademiyi geliştirmeye izin verir", () => {
  const now = new Date("2026-12-02T10:00:00Z");
  const facilities = currentFacilities({ stadium: { level: 4 } }, now);
  const html = renderToStaticMarkup(createElement(FacilitiesScreen, {
    remote: { facilities, budget: 500_000, blocked: 180_000, serverNowMs: now.getTime() },
  }));
  expect(html).toMatch(/Seviye <strong[^>]*>4<\/strong> \/ 10/);
  expect(html).toContain("500.000 AS");
  expect(html).toContain("180.000 AS");
  expect(html).toContain("320.000 AS");
  const academyButton = html.match(/<button[^>]*aria-label="Gençlik akademisi tesisini geliştir"[^>]*>/i)?.[0];
  expect(academyButton).toBeDefined();
  expect(academyButton).not.toContain(' disabled=""');
  expect(html).not.toContain("Demo bütçesi");
});

it("kulüp yoksa dünya sayfasına yönlendirir", () => {
  const html = renderToStaticMarkup(createElement(FacilitiesScreen, { remote: null }));
  expect(html).toContain('href="/dunya"');
  expect(html).toContain("Tesisler için bir dünyaya katıl.");
});

it("RPC hatasını aynen gösterir ve başarılı işlemde sayfayı yeniler", async () => {
  const message = "Devam eden bir inşaat var.";
  rpc.mockResolvedValueOnce({ error: { message } }).mockResolvedValueOnce({ error: null });

  const result = await startFacilityUpgrade("youthAcademy");
  expect(rpc).toHaveBeenCalledWith("start_facility_upgrade", { p_club: "club", p_type: "youthAcademy" });
  expect(result).toEqual({ ok: false, error: message });
  expect(renderToStaticMarkup(createElement(FacilityError, { error: result.ok ? undefined : result.error })))
    .toBe(`<p role="alert">${message}</p>`);
  expect(revalidatePath).not.toHaveBeenCalled();
  await expect(startFacilityUpgrade("youthAcademy")).resolves.toEqual({ ok: true });
  expect(revalidatePath).toHaveBeenCalledWith("/tesisler");
});
