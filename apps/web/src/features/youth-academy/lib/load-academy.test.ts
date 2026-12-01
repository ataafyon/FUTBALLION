import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ getSupabaseServerClient: vi.fn() }));

const { academyLevel } = await import("./load-academy");

it("biten inşaatı akademi seviyesine sayar", () => {
  const now = new Date("2026-12-02T09:00:00Z");
  expect(academyLevel(undefined, now)).toBe(1);
  expect(academyLevel({ level: 3, upgradeCompletesAt: null }, now)).toBe(3);
  expect(academyLevel({ level: 3, upgradeCompletesAt: "2026-12-02T08:59:00Z" }, now)).toBe(4);
  expect(academyLevel({ level: 3, upgradeCompletesAt: "2026-12-02T09:01:00Z" }, now)).toBe(3);
  expect(academyLevel({ level: 10, upgradeCompletesAt: "2026-12-01T00:00:00Z" }, now)).toBe(10);
});
