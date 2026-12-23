// 五元引水瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/yinshui.html';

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
  await expect(page.locator('h1')).toHaveText('五元引水');
  await expect(page.locator('#pipes .p')).toHaveCount(16); // 初階 4×4
  await expect(page.locator('#pipes .p .tok')).not.toHaveCount(0); // 水源＋農田
  expect(errors).toEqual([]);
});

test('點擊旋轉計次、右鍵逆轉', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  const movable = page.locator('#pipes .p:not(.lock)').first();
  await movable.click();
  await expect(page.locator('#stat')).toContainText('轉了 1 次');
  await movable.click({ button: 'right' });
  await expect(page.locator('#stat')).toContainText('轉了 2 次');
  expect(errors).toEqual([]);
});

test('只靠提示完成一片田', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (let i = 0; i < 20; i++) {
    if (await page.locator('#msg').textContent().then((t) => t?.includes('全部接通'))) break;
    await page.click('#hintBtn');
    await page.waitForTimeout(100);
  }
  await expect(page.locator('#msg')).toContainText('水路全部接通', { timeout: 3000 });
  expect(errors).toEqual([]);
});

test('難度切換到高階：36 格＋3 固定管', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#tiers button[data-t="h"]');
  await expect(page.locator('#pipes .p')).toHaveCount(36);
  await expect(page.locator('#pipes .p.lock')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
