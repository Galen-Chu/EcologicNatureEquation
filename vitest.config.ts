import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // e2e/ 是 Playwright 的測試（pnpm e2e），不跑在 Vitest
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**'],
    // 復育高階批次是長時間同步運算，會觸發 vitest-worker 內部的
    // 「Timeout calling onTaskUpdate」RPC 逾時——測試本身全綠，屬基礎設施雜訊，明確忽略。
    dangerouslyIgnoreUnhandledErrors: true,
  },
});
