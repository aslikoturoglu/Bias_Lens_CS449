import { defineConfig, devices } from "@playwright/test";

// Minimal bootstrap for now — the full responsive suite (5 viewports,
// webServer, screenshots) is built in Phase 8 (see BUILD_PROMPT.md §10).
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
