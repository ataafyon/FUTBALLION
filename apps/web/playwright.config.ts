import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./e2e",
  // Vitest'in varsayılan .test.ts ve .spec.ts desenlerinden ayrı tutulur.
  testMatch: "**/*.e2e.ts",
  use: { baseURL },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm build && pnpm start --hostname 127.0.0.1 --port 3100",
    url: baseURL,
    timeout: 180_000,
  },
});
