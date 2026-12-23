// 五元尋火瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/xunhuo.html';
const DONE = '林地安全了';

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

test('載入無主控台錯誤，開局線索已翻開', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await expect(page.locator('h1')).toHaveText('五元尋火');
  await expect(page.locator('#board .t')).toHaveCount(36);
  expect(await page.locator('#board .t.open').count()).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('各難度只靠提示解完，失誤 0', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (const t of ['l', 'm', 'h']) {
    await page.click(`#app .seg [data-t="${t}"]`);
    for (let i = 0; i < 400; i++) {
      if ((await page.locator('#msg').textContent())?.includes(DONE)) break;
      await page.click('#hintBtn');
    }
    await expect(page.locator('#msg')).toContainText(DONE);
    await expect(page.locator('#miss')).toHaveText('0');
  }
  expect(errors).toEqual([]);
});

test('標記模式可插旗', async ({ page }) => {
  await page.goto(GAME);
  await page.click('#modeSeg [data-t="flag"]');
  await page.locator('#board .t.hid').first().click();
  await expect(await page.locator('#board .t.flag').count()).toBeGreaterThan(0);
});

test('點翻開格會框出感應範圍', async ({ page }) => {
  await page.goto(GAME);
  await page.locator('#board .t.open').first().click();
  await expect(await page.locator('#board .t.area').count()).toBeGreaterThan(0);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
