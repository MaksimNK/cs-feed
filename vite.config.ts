import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
const base = process.env.PAGES ? "/cs-feed/" : "/";
export default defineConfig({
  root: "apps/web",
  base,
  oxc: { jsx: { runtime: "automatic" } },
  build: { outDir: "../../dist", emptyOutDir: true },
  plugins: [
    tailwind(),
    VitePWA({
      manifest: false,
      injectRegister: false,
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,json,webmanifest}"],
        navigateFallback: base + "index.html",
      },
    }),
  ],
});
