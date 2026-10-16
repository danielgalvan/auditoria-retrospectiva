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
    maxWorkers: env.CI ? 4 : 12,
    coverage: {
      include: ["src/**/*.{js,jsx}"],
      thresholds: {
        statements: 80,
        branches: 70,
        functions: 80,
        lines: 82,
      },
    },
  },
});
