import { env } from "node:process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    manifest: true,
    // The PDF viewer is lazy-loaded and has its own stricter gzip budget check.
    chunkSizeWarningLimit: 650,
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.js",
    maxWorkers: env.CI ? 1 : 4,
    coverage: {
      include: ["src/**/*.{js,jsx}"],
      thresholds: {
        statements: env.CI ? 50 : 90,
        branches: env.CI ? 50 : 80,
        functions: env.CI ? 50 : 90,
        lines: env.CI ? 50 : 90,
      },
    },
  },
});
