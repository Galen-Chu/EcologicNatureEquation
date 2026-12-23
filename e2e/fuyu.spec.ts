// 五元復育瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/fuyu.html';
const SUCCESS = '荒地復育成功';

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

test('載入無主控台錯誤，盤面與工具就位', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await expect(page.locator('h1')).toHaveText('五元復育');
  await expect(page.locator('#stage .c')).toHaveCount(25);
  await expect(page.locator('#tools .tool')).toHaveCount(2); // 第一關：太陽＋雨
  expect(errors).toEqual([]);
});

test('學習路線第一關：只靠提示＋開始循環過關', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (let i = 0; i < 20; i++) {
    const t = (await page.locator('#msg').textContent()) ?? '';
    if (t.includes('一組解法')) break;
    await page.click('#hintBtn');
  }
  await expect(page.locator('#msg')).toContainText('一組解法');
  await page.click('#runBtn');
  await expect(page.locator('#msg')).toContainText(SUCCESS, { timeout: 30_000 });
  await expect(page.locator('#msg')).toContainText('★★★');
  expect(errors).toEqual([]);
});

test('切換隨機模式可開新地', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#app .seg [data-t="m"]');
  await expect(page.locator('#stage .c')).toHaveCount(36);
  await page.click('#newBtn');
  await expect(page.locator('#stage .c')).toHaveCount(36);
  expect(errors).toEqual([]);
});

test('放工具與收回：工具計數變化', async ({ page }) => {
  await page.goto(GAME);
  const before = await page.locator('#tools .tool').first().textContent();
  await page.locator('#stage .c.bare').first().click();
  const after = await page.locator('#tools .tool').first().textContent();
  expect(after).not.toBe(before);
  await page.locator('#stage .c.bare .tok').first().click(); // 收回（點已放的格）
  const restored = await page.locator('#tools .tool').first().textContent();
  expect(restored).toBe(before);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
