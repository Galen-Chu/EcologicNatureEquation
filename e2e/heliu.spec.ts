// 五元合流瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/heliu.html';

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

test('載入無主控台錯誤，盤面與任務卡就位', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await expect(page.locator('h1')).toHaveText('五元合流');
  await expect(page.locator('#board .cell')).toHaveCount(25);
  await expect(page.locator('#task .tchip')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('鍵盤滑動會改變盤面與步數（DOM 與狀態同步）', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  const before = await page.locator('#board').innerHTML();
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
    await page.keyboard.press(key);
  }
  await expect(page.locator('#moves, .count b').first()).toBeVisible();
  const moves = await page.evaluate(() => Number(document.querySelector('.count')?.textContent?.match(/步數 (\d+)/)?.[1] ?? 0));
  expect(moves).toBeGreaterThan(0);
  const after = await page.locator('#board').innerHTML();
  expect(after === before).toBe(false);
  expect(errors).toEqual([]);
});

test('方向鈕可滑動（滑鼠／觸控替代）', async ({ page }) => {
  await page.goto(GAME);
  await page.click('.padb[data-d="3"]');
  await page.click('.padb[data-d="1"]');
  const moves = await page.evaluate(() => Number(document.querySelector('.count')?.textContent?.match(/步數 (\d+)/)?.[1] ?? 0));
  expect(moves).toBeGreaterThan(0);
});

test('初階只靠提示完成任務', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (let i = 0; i < 260; i++) {
    const txt = (await page.locator('#msg').textContent()) ?? '';
    if (txt.includes('任務完成')) break;
    await page.click('#hintBtn');
  }
  await expect(page.locator('#msg')).toContainText('任務完成');
  expect(errors).toEqual([]);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
