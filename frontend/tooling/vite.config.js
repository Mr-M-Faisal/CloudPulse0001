import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
const publicDir = "frontend/public";
export default defineConfig(({ command }) => ({
  publicDir,
  plugins: [
    tailwindcss(),
    tanstackStart({
      srcDirectory: "frontend",
      router: { disableTypes: true, tmpDir: "frontend/.tanstack/tmp" },
      start: { entry: "../backend/app/start" },
      server: { entry: "../backend/app/server" },
    }),
    command === "build" &&
      nitro({
        preset: "node-server",
        output: { dir: resolve("frontend/.output") },
        inlineDynamicImports: true,
        publicAssets: [{ dir: publicDir, maxAge: 0 }],
      }),
    viteReact(),
  ],
}));
