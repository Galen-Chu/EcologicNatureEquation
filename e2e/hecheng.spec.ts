// 五元合成瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/hecheng.html';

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
  await expect(page.locator('h1')).toHaveText('五元合成');
  await expect(page.locator('#inv .item')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('第一關：太陽＋海洋做出雲，過關對話框出現', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#inv .item:has-text("太陽")');
  await page.click('#inv .item:has-text("海洋")');
  await expect(page.locator('#msg')).toContainText('雲', { timeout: 5000 });
  await expect(page.locator('#winBox')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('#winText')).toContainText('你做出了雲');
  expect(errors).toEqual([]);
});

test('看提示顯示本關提示文字', async ({ page }) => {
  await page.goto(GAME);
  await page.click('#hintBtn');
  await expect(page.locator('#hint')).toBeVisible();
  await expect(page.locator('#hint')).toContainText('太陽');
});

test('自由實驗：背包無限、圖鑑計數增加', async ({ page }) => {
  await page.goto(GAME);
  await page.click('#lv6'); // 自由實驗
  await expect(page.locator('#lvName')).toHaveText('自由實驗');
  const before = await page.locator('#prog').textContent();
  await page.click('#inv .item:has-text("太陽")');
  await page.click('#inv .item:has-text("海洋")');
  await expect(page.locator('#msg')).toContainText('新發現', { timeout: 5000 });
  const after = await page.locator('#prog').textContent();
  expect(Number(after?.replace(/\D/g, ''))).toBeGreaterThan(Number(before?.replace(/\D/g, '')));
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
