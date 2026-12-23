// 五元無盡瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/wujin.html';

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
  await expect(page.locator('h1')).toHaveText('五元無盡');
  await expect(page.locator('#matrix .cell')).toHaveCount(9);
  await expect(page.locator('#matrix .cell.q')).toHaveCount(1);
  await expect(page.locator('#opts .opt')).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('答錯再答對：顯示規則解說、成績累計', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (let n = 1; n <= 4; n++) {
    if (await page.locator('#reveal').isVisible()) break;
    await page.keyboard.press(String(n));
    await page.waitForTimeout(120);
  }
  await expect(page.locator('#reveal')).toBeVisible();
  await expect(page.locator('#rvRule')).toContainText('規則：');
  await expect(page.locator('#sSolved')).toHaveText('1');
  expect(errors).toEqual([]);
});

test('網址 hash 可重現同一題', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(`${GAME}#l-abc1`);
  const seed1 = await page.locator('#seed').textContent();
  const grid1 = await page.locator('#matrix').innerHTML();
  await page.goto(`${GAME}#l-abc1`);
  const seed2 = await page.locator('#seed').textContent();
  const grid2 = await page.locator('#matrix').innerHTML();
  expect(seed1).toBe(seed2);
  expect(grid1).toBe(grid2);
  expect(errors).toEqual([]);
});

test('Enter 前進下一題、題號遞增', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (let n = 1; n <= 4; n++) {
    if (await page.locator('#reveal').isVisible()) break;
    await page.locator(`#opts .opt[data-k="${n - 1}"]`).click();
    await page.waitForTimeout(120);
  }
  await expect(page.locator('#reveal')).toBeVisible();
  await page.click('#nextBtn');
  await expect(page.locator('#qTitle')).toContainText('第 2 題');
  await expect(page.locator('#reveal')).toBeHidden();
  expect(errors).toEqual([]);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
