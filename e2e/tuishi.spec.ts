// 五元推石瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/tuishi.html';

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

test('載入無主控台錯誤，園子與目標就位', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await expect(page.locator('h1')).toHaveText('五元推石');
  await expect(page.locator('#stage .c')).toHaveCount(49); // 7×7（5×5+外牆）
  await expect(page.locator('#goal')).toBeVisible();
  expect(errors).toEqual([]);
});

test('鍵盤移動會更新步數', async ({ page }) => {
  await page.goto(GAME);
  await page.waitForFunction(() => document.querySelector('#moves') !== null, { timeout: 30_000 });
  for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowRight']) await page.keyboard.press(k);
  await expect(page.locator('#moves')).not.toHaveText('0');
});

test('初階只靠提示完成', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.waitForFunction(() => document.querySelector('#pushes') !== null, { timeout: 30_000 });
  for (let i = 0; i < 40; i++) {
    if ((await page.locator('#msg').textContent())?.includes('完成！')) break;
    await page.click('#hintBtn');
    await page.waitForTimeout(300);
  }
  await expect(page.locator('#msg')).toContainText('完成！');
  expect(errors).toEqual([]);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
