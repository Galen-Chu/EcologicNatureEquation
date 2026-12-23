// 五元拼地瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/pindi.html';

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
  await expect(page.locator('h1')).toHaveText('五元拼地');
  await expect(page.locator('#board .c')).toHaveCount(16); // 初階 4×4
  await expect(page.locator('#offer button')).toHaveCount(2); // 二選一
  await expect(page.locator('#orders .ord')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('放置推進回合、復原回上一回合', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await expect(page.locator('#title')).toHaveText('第 1 / 15 回合');
  await page.locator('#board .c:not(.full):not(.rock)').first().click();
  await expect(page.locator('#title')).toHaveText('第 2 / 15 回合');
  await page.click('#undoBtn');
  await expect(page.locator('#title')).toHaveText('第 1 / 15 回合');
  expect(errors).toEqual([]);
});

test('照提示玩完整張地圖並結算星等', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (let i = 0; i < 40; i++) {
    if (await page.locator('#title').textContent().then((t) => t?.includes('完成'))) break;
    await page.click('#hintBtn');
    await page.locator('#board .c.hl').click();
    await page.waitForTimeout(60);
  }
  await expect(page.locator('#title')).toHaveText('地圖完成', { timeout: 3000 });
  await expect(page.locator('#msg')).toContainText('電腦', { timeout: 3000 });
  await expect(page.locator('#msg')).toContainText('★');
  expect(errors).toEqual([]);
});

test('難度切換到高階：6×6、4 岩石', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#tiers button[data-t="h"]');
  await expect(page.locator('#board .c')).toHaveCount(36);
  await expect(page.locator('#board .c.rock')).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
