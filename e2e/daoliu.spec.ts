// 五元導流瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/daoliu.html';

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

test('載入無主控台錯誤', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await expect(page.locator('h1')).toHaveText('五元導流');
  await expect(page.locator('#stage .fcell')).toHaveCount(25); // 初階 5×5
  await expect(page.locator('#stage .rune')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('只靠提示完成一陣', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (let i = 0; i < 25; i++) {
    if (await page.locator('#msg').textContent().then((t) => t?.includes('能量流進陣心'))) break;
    await page.click('#hintBtn');
    await page.waitForTimeout(100);
  }
  await expect(page.locator('#msg')).toContainText('能量流進陣心', { timeout: 3000 });
  expect(errors).toEqual([]);
});

test('起點與陣心標記、路徑只畫一格', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await expect(page.locator('#stage .fcell .tag', { hasText: '起' })).toHaveCount(1);
  await expect(page.locator('#stage .fcell .tag', { hasText: '陣' })).toHaveCount(1);
  await expect(page.locator('#stage .fcell.on')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('難度切換到中階：6×6 三符文', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#tiers button[data-t="m"]');
  await expect(page.locator('#stage .fcell')).toHaveCount(36);
  await expect(page.locator('#stage .rune')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
