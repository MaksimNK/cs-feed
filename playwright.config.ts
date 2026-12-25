import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  webServer: {
    command: "pnpm preview --host 127.0.0.1",
    port: 4173,
    reuseExistingServer: !process.env.CI,
  },
  use: { baseURL: "http://127.0.0.1:4173" },
  projects: [
    {
      name: "mobile",
      use: {
        viewport: { width: 320, height: 680 },
        hasTouch: true,
        isMobile: true,
      },
    },
    { name: "desktop", use: { viewport: { width: 1300, height: 900 } } },
  ],
});
