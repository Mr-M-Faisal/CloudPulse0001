import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
const publicDir = "public";
export default defineConfig(({ command }) => ({
  publicDir,
  server: { fs: { allow: [resolve("..")] } },
  resolve: { dedupe: ["react", "react-dom", "@tanstack/react-start", "@tanstack/react-router"] },
  plugins: [
    tailwindcss(),
    tanstackStart({
      srcDirectory: ".",
      router: { disableTypes: true, tmpDir: ".tanstack/tmp" },
      start: { entry: "../backend/app/start" },
      server: { entry: "../backend/app/server" },
    }),
    command === "build" &&
      nitro({
        preset: "node-server",
        output: { dir: resolve(".output") },
        inlineDynamicImports: true,
        publicAssets: [{ dir: publicDir, maxAge: 0 }],
      }),
    viteReact(),
  ],
}));
