// 五元矩陣瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/juzhen.html';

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
  await expect(page.locator('h1')).toHaveText('五元矩陣');
  await expect(page.locator('#matrix .cell')).toHaveCount(9);
  await expect(page.locator('#matrix .cell.q')).toHaveCount(1);
  await expect(page.locator('#opts .opt')).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('數字鍵作答：答錯有提示訊息，答對顯示規則解說', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  // 逐一按數字鍵直到答對（答錯的選項會被停用）
  for (let n = 1; n <= 4; n++) {
    if (await page.locator('#reveal').isVisible()) break;
    await page.keyboard.press(String(n));
    await page.waitForTimeout(150);
  }
  await expect(page.locator('#reveal')).toBeVisible();
  await expect(page.locator('#rvRule')).toContainText('規則：');
  await expect(page.locator('#rvText')).not.toBeEmpty();
  expect(errors).toEqual([]);
});

test('看提示顯示本題提示文字', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#hintBtn');
  await expect(page.locator('#hint')).toBeVisible();
  await expect(page.locator('#hint')).toContainText('算式');
  expect(errors).toEqual([]);
});

test('完成全部 8 題出現結算', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (let q = 0; q < 8; q++) {
    await page.click('#hintBtn');
    await expect(page.locator('#hint')).toBeVisible();
    for (let n = 1; n <= 5; n++) {
      if (await page.locator('#reveal').isVisible()) break;
      await page.locator(`#opts .opt[data-k="${n - 1}"]`).click();
      await page.waitForTimeout(120);
    }
    await expect(page.locator('#reveal')).toBeVisible();
    await page.click('#nextBtn');
    await page.waitForTimeout(120);
  }
  await expect(page.locator('#endBox')).toBeVisible();
  await expect(page.locator('#endScore')).toHaveText(/\d+ \/ 8/);
  await expect(page.locator('#prog')).toContainText('已解開 8 / 8');
  expect(errors).toEqual([]);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
