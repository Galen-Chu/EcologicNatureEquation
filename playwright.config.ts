import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://localhost:4183',
  },
  webServer: {
    command: 'pnpm exec vite preview --port 4183 --strictPort',
    port: 4183,
    reuseExistingServer: !process.env.CI,
  },
});
