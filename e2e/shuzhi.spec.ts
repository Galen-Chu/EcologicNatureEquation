// 五元數織瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/shuzhi.html';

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

test('載入無主控台錯誤，盤面與調色盤就位', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await expect(page.locator('h1')).toHaveText('五元數織');
  await expect(page.locator('#board .cell')).toHaveCount(36);
  expect(await page.locator('#pal button').count()).toBeGreaterThan(2);
  expect(errors).toEqual([]);
});

test('初階只靠提示完成，顯示風景名稱', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (let i = 0; i < 120; i++) {
    if ((await page.locator('#msg').textContent())?.includes('完成了')) break;
    await page.click('#hintBtn');
  }
  await expect(page.locator('#msg')).toContainText('完成了');
  await expect(page.locator('#msg')).toContainText('這是一幅');
  expect(errors).toEqual([]);
});

test('點擊填色與切換工具', async ({ page }) => {
  await page.goto(GAME);
  const cell = page.locator('#board .cell').nth(3);
  await cell.click();
  await expect(cell).toHaveCSS('background-color', /rgb/);
  await page.click('#pal [data-v="-1"]');
  const other = page.locator('#board .cell').nth(5);
  await other.click();
  await expect(other).toHaveClass(/x/);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
