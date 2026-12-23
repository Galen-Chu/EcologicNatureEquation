// 五元水路瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/shuilu.html';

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
  await expect(page.locator('h1')).toHaveText('五元水路');
  await expect(page.locator('#board .cells i')).toHaveCount(25); // 初階 5×5
  await expect(page.locator('#board .ep')).toHaveCount(8); // 4 條＝8 端點
  await expect(page.locator('#targets .tg')).not.toHaveCount(0);
  expect(errors).toEqual([]);
});

test('只靠提示完成一題', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (let i = 0; i < 8; i++) {
    if (await page.locator('#msg').textContent().then((t) => t?.includes('全部接通'))) break;
    await page.click('#hintBtn');
    await page.waitForTimeout(150);
  }
  await expect(page.locator('#msg')).toContainText('全部接通', { timeout: 3000 });
  expect(errors).toEqual([]);
});

test('滑鼠拖曳畫出一小段水路', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  const board = await page.locator('#board').boundingBox();
  const ep = page.locator('#board .ep').first();
  const epBox = await ep.boundingBox();
  expect(board && epBox).toBeTruthy();
  const n = 5;
  const cell = Math.floor(epBox!.x + epBox!.width / 2);
  // 從端點往相鄰格拖一格（端點格 → 同列下一格）
  const x0 = epBox!.x + epBox!.width / 2;
  const y0 = epBox!.y + epBox!.height / 2;
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x0 + board!.width / n, y0, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('#board svg polyline')).toHaveCount(1);
  expect(errors).toEqual([]);
  void cell;
});

test('難度切換到中階：6×6、10 端點', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#tiers button[data-t="m"]');
  await expect(page.locator('#board .cells i')).toHaveCount(36);
  await expect(page.locator('#board .ep')).toHaveCount(10);
  expect(errors).toEqual([]);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
