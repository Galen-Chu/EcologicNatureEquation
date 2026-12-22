import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // e2e/ 是 Playwright 的測試（pnpm e2e），不跑在 Vitest
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**'],
  },
});
