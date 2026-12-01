import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";

// base path: GitHub Pages serves this repo at /<repo-name>/, a custom domain
// later will use "/" (see docs/DOMAIN_PLAN.md). Override with VITE_BASE_PATH.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const useHttps = process.env.VITE_HTTPS === "1";

  return {
    base: env.VITE_BASE_PATH || "/Bias_Lens_CS449/",
    plugins: [react(), tailwindcss(), ...(useHttps ? [basicSsl()] : [])],
    server: {
      host: useHttps ? true : undefined,
    },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      css: true,
      exclude: ["node_modules/**", "e2e/**"],
    },
  };
});
