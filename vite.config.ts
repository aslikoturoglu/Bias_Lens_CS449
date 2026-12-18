import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import { VitePWA } from "vite-plugin-pwa";

// base path: GitHub Pages serves this repo at /<repo-name>/, a custom domain
// later will use "/" (see docs/DOMAIN_PLAN.md). Override with VITE_BASE_PATH.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const useHttps = process.env.VITE_HTTPS === "1";

  // A site built without these would open but fail at the first sign-up.
  if (env.VITE_DATA_BACKEND === "remote") {
    for (const name of [
      "VITE_SUPABASE_URL",
      "VITE_SUPABASE_PUBLISHABLE_KEY",
      "VITE_ADMIN_PIN",
    ]) {
      if (!env[name]) throw new Error(`${name} must be set when VITE_DATA_BACKEND=remote`);
    }
    if (/^sb_secret_/.test(env.VITE_SUPABASE_PUBLISHABLE_KEY)) {
      throw new Error("VITE_SUPABASE_PUBLISHABLE_KEY holds a secret key. Use the publishable one.");
    }
  }

  return {
    base: env.VITE_BASE_PATH || "/Bias_Lens_CS449/",
    plugins: [
      react(),
      tailwindcss(),
      ...(useHttps ? [basicSsl()] : []),
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["apple-touch-icon.png"],
        manifest: {
          name: "Bias Lens",
          short_name: "Bias Lens",
          description: "Scan the card, find the problem, fix it.",
          theme_color: "#1F2933",
          background_color: "#1F2933",
          display: "standalone",
          icons: [
            { src: "pwa-192.png", sizes: "192x192", type: "image/png" },
            { src: "pwa-512.png", sizes: "512x512", type: "image/png" },
            {
              src: "pwa-maskable-512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,ico,png,svg,webmanifest}"],
        },
      }),
    ],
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
