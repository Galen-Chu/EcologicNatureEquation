// 五元村落瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/cunluo.html';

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
  await expect(page.locator('h1')).toHaveText('五元村落');
  await expect(page.locator('#village .house')).toHaveCount(3); // 初階 3 戶
  await expect(page.locator('#village .pick')).toHaveCount(6); // 2 類別 × 3 戶
  await expect(page.locator('#clues li')).not.toHaveCount(0);
  expect(errors).toEqual([]);
});

test('點格開選單、填值後格子有內容', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.locator('#village .pick').first().click();
  await expect(page.locator('#menu')).toBeVisible();
  await page.locator('#menu button[data-v="0"]').click();
  await expect(page.locator('#menu')).toBeHidden();
  await expect(page.locator('#village .pick.set').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('只靠提示完成一村', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (let i = 0; i < 10; i++) {
    if (await page.locator('#msg').textContent().then((t) => t?.includes('全村'))) break;
    await page.click('#hintBtn');
    await page.waitForTimeout(120);
  }
  await expect(page.locator('#msg')).toContainText('全村的組合都對了', { timeout: 3000 });
  expect(errors).toEqual([]);
});

test('線索可劃掉', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.locator('#clues li').first().click();
  await expect(page.locator('#clues li.off')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
