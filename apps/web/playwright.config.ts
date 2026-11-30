import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";
const testsMembership = Boolean(process.env.E2E_MEMBERSHIP_ADMIN_USERNAME && process.env.E2E_MEMBERSHIP_ADMIN_PASSWORD);

export default defineConfig({
  testDir: "./e2e",
  // Vitest'in varsayılan .test.ts ve .spec.ts desenlerinden ayrı tutulur.
  testMatch: "**/*.e2e.ts",
  use: { baseURL },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm build && pnpm start --hostname 127.0.0.1 --port 3100",
    // Demo testleri geliştiricinin .env.local dosyasındaki Supabase'e bağlanmaz.
    env: testsMembership ? undefined : {
      FUTBALLION_E2E_DEMO: "1",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
    },
    url: baseURL,
    timeout: 180_000,
  },
});
