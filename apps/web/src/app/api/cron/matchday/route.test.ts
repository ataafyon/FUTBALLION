import { afterEach, expect, it, vi } from "vitest";
import { GET } from "./route";

const { rpc, runMatchday } = vi.hoisted(() => ({
  rpc: vi.fn(),
  runMatchday: vi.fn().mockResolvedValue(2),
}));

vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc }) }));
vi.mock("../../../../features/server-matchday/lib/run", () => ({ runMatchday }));
vi.mock("../../../../features/server-matchday/lib/supabase-store", () => ({ createMatchdayStore: () => ({}) }));
vi.mock("../../../../features/server-matchday/lib/transfer-cron", () => ({ runTransferCron: async () => {} }));
vi.mock("../../../../features/server-youth/lib/run", () => ({ runDueYouthTrainings: async () => 0 }));
vi.mock("../../../../features/notifications/lib/push-cycle", () => ({ runPushCycle: async () => ({ sent: 0 }) }));
vi.mock("../../../../features/notifications/lib/push-server", () => ({ createPushStore: () => ({}), createWebPushSender: () => ({}) }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("tesis tamamlama RPC'si hata verse de maç gününü çalıştırır", async () => {
  vi.stubEnv("CRON_SECRET", "test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.example");
  vi.stubEnv("SUPABASE_SECRET_KEY", "test-service-role");
  const error = { message: "Tesis hatası" };
  rpc.mockResolvedValueOnce({ error });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = await GET(new Request("https://test.example/api/cron/matchday", {
    headers: { authorization: "Bearer test" },
  }));
  expect(rpc).toHaveBeenCalledWith("complete_facility_upgrades");
  expect(log).toHaveBeenCalledWith("Tesis inşaatları tamamlanamadı.", error);
  expect(runMatchday).toHaveBeenCalledOnce();
  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual({ played: 2, notifications: 0 });
});
