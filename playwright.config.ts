import { defineConfig, devices } from "@playwright/test";

const BASE_URL = "http://localhost:5174/Bias_Lens_CS449/";

const RESPONSIVE_SPECS = [
  /responsive-flow\.spec\.ts/,
  /full-flow\.spec\.ts/,
  /study-flow\.spec\.ts/,
];

// Full responsive suite from BUILD_PROMPT.md §7/§10: the lens-challenge and
// full-card flows run at all 5 target viewports; all-cards-flow (slow, not
// viewport-sensitive) and the mirror-decode check each run once.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  webServer: [
    {
      command: "npm run dev -- --port 5174 --bypass-lock",
      url: BASE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      // study-flow.spec.ts: the same app with the tests inside it.
      command: "npm run dev -- --port 5176 --bypass-lock",
      url: BASE_URL.replace("5174", "5176"),
      env: { VITE_IN_APP_TESTS: "1" },
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /mirror-decode\.spec\.ts/,
    },
    {
      name: "360x740",
      use: { viewport: { width: 360, height: 740 } },
      testMatch: RESPONSIVE_SPECS,
    },
    {
      name: "390x844",
      use: { viewport: { width: 390, height: 844 } },
      testMatch: RESPONSIVE_SPECS,
    },
    {
      name: "768x1024",
      use: { viewport: { width: 768, height: 1024 } },
      testMatch: RESPONSIVE_SPECS,
    },
    {
      name: "1280x800",
      use: { viewport: { width: 1280, height: 800 } },
      testMatch: [...RESPONSIVE_SPECS, /all-cards-flow\.spec\.ts/],
    },
    {
      name: "1920x1080",
      use: { viewport: { width: 1920, height: 1080 } },
      testMatch: RESPONSIVE_SPECS,
    },
  ],
});
