import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  cacheDir: "frontend/node_modules/.vite-test",
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./frontend/test/setup.js"],
    include: ["{frontend,backend}/**/*.{test,spec}.{js,jsx}"],
  },
});
