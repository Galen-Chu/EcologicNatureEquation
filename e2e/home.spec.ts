// 首頁（大廳）瀏覽器測試：分類分組、全部可玩、進度徽章（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

async function collectErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
});

test('載入無主控台錯誤：分組齊全、20 款全部可點進', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('五元益智解謎');
  await expect(page.locator('link[rel="icon"]')).toHaveCount(1);
  await expect(page.locator('.games a.card')).toHaveCount(20);
  await expect(page.locator('.lobby > .cat')).toHaveCount(7);
  await expect(page.locator('.games a.card:not(.ready)')).toHaveCount(0);
  const hrefs = await page.locator('.games a.card').evaluateAll((els) =>
    (els as HTMLAnchorElement[]).map((a) => a.getAttribute('href')),
  );
  for (const h of hrefs) expect(h).toMatch(/^\/pages\/[a-z]+\.html$/);
  expect(errors).toEqual([]);
});

test('進度徽章：讀得到各款存檔', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      'five.fanpai.v1',
      JSON.stringify({ lastTier: 'm', path: { solvedByTier: { m: 3 }, bestStars: { m: 2 } } }),
    );
    localStorage.setItem(
      'five.xingzhen.v1',
      JSON.stringify({ path: { solvedByTier: { l: 4, h: 2 } } }),
    );
  });
  await page.goto('/');
  const fanpai = page.locator('.games a.card', { hasText: '五元翻牌' });
  await expect(fanpai.locator('.prog')).toHaveText('已解 3 副・最好 ★2');
  const xingzhen = page.locator('.games a.card', { hasText: '五元星陣' });
  await expect(xingzhen.locator('.prog')).toHaveText('已解 6 關');
  // 沒存檔的款不出徽章
  const heliu = page.locator('.games a.card', { hasText: '五元合流' });
  await expect(heliu.locator('.prog')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
