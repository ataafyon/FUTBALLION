import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "../../../proxy";

const { getClaims, maybeSingle } = vi.hoisted(() => ({
  getClaims: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock("../../../lib/supabase/env", () => ({
  supabaseEnv: { url: "https://test.supabase.co", publishableKey: "test" },
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { getClaims },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
  }),
}));

function request(path: string) {
  return new NextRequest(new URL(path, "https://futballion.invalid"));
}

describe("Proxy yönetici erişimi", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getClaims.mockResolvedValue({ data: { claims: { sub: "uye" } } });
  });

  it.each(["/mac/3d-demo", "/mac/3d-demo/figur", "/mac/izle", "/yonetim/uyeler"])(
    "%s için oyuncuya 404 döner, yöneticiye geçiş verir",
    async (path) => {
      maybeSingle.mockResolvedValueOnce({ data: { approval_status: "approved", is_admin: false } });
      const denied = await proxy(request(path));
      expect(denied.status).toBe(404);
      expect(denied.headers.get("cache-control")).toBe("private, no-store");

      maybeSingle.mockResolvedValueOnce({ data: { approval_status: "approved", is_admin: true } });
      expect((await proxy(request(path))).headers.get("x-middleware-next")).toBe("1");
    },
  );

  it.each(["/mac", "/mac/canli"])("%s için onaylı oyuncuya geçiş verir", async (path) => {
    maybeSingle.mockResolvedValue({ data: { approval_status: "approved", is_admin: false } });
    expect((await proxy(request(path))).headers.get("x-middleware-next")).toBe("1");
  });

  it("onay bekleyen üyeyi onay sayfasına yönlendirir", async () => {
    maybeSingle.mockResolvedValue({ data: { approval_status: "pending", is_admin: true } });
    expect((await proxy(request("/mac/izle"))).headers.get("location")).toBe("https://futballion.invalid/onay-bekleniyor");
  });

  it("misafire vitrini açar ve demo adresinde girişe yönlendirir", async () => {
    getClaims.mockResolvedValue({ data: null });
    expect((await proxy(request("/vitrin"))).headers.get("x-middleware-next")).toBe("1");
    expect((await proxy(request("/mac/izle"))).headers.get("location")).toBe("https://futballion.invalid/giris");
    expect(maybeSingle).not.toHaveBeenCalled();
  });
});
