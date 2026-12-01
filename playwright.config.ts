import { defineConfig, devices } from "@playwright/test";

const BASE_URL = "http://localhost:5174/Bias_Lens_CS449/";

// The viewport-tagged projects below are the start of the full responsive
// suite from BUILD_PROMPT.md §7/§10 (Phase 8 expands this with the complete
// participant flow and screenshot review for every screen).
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run dev -- --port 5174 --bypass-lock",
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /mirror-decode\.spec\.ts/,
    },
    {
      name: "360x740",
      use: { viewport: { width: 360, height: 740 } },
      testMatch: /responsive-flow\.spec\.ts/,
    },
    {
      name: "390x844",
      use: { viewport: { width: 390, height: 844 } },
      testMatch: /responsive-flow\.spec\.ts/,
    },
    {
      name: "768x1024",
      use: { viewport: { width: 768, height: 1024 } },
      testMatch: /responsive-flow\.spec\.ts/,
    },
    {
      name: "1280x800",
      use: { viewport: { width: 1280, height: 800 } },
      testMatch: /responsive-flow\.spec\.ts/,
    },
    {
      name: "1920x1080",
      use: { viewport: { width: 1920, height: 1080 } },
      testMatch: /responsive-flow\.spec\.ts/,
    },
  ],
});
