// 五元星陣瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/xingzhen.html';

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
  await expect(page.locator('h1')).toHaveText('五元星陣');
  await expect(page.locator('#stage .node')).toHaveCount(5); // 初階五角星
  await expect(page.locator('#stage .node.lock')).toHaveCount(1);
  await expect(page.locator('#stage .elab')).not.toHaveCount(0);
  expect(errors).toEqual([]);
});

test('只靠提示完成一陣', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (let i = 0; i < 8; i++) {
    if (await page.locator('#msg').textContent().then((t) => t?.includes('法陣平衡'))) break;
    await page.click('#hintBtn');
    await page.waitForTimeout(150);
  }
  await expect(page.locator('#msg')).toContainText('法陣平衡', { timeout: 3000 });
  expect(errors).toEqual([]);
});

test('托盤選取→放置→取回', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#below [data-tray]');
  const empty = page.locator('#stage .node:not(.lock):not(.full)');
  const n0 = await empty.count();
  await empty.first().click();
  await expect(page.locator('#stage .node.full')).toHaveCount(2); // 固定 1＋剛放 1
  await page.locator('#stage .node.full:not(.lock)').first().click(); // 取回
  await expect(page.locator('#stage .node.full')).toHaveCount(1);
  expect(n0).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('難度切換到高階：七節點', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#tiers button[data-t="h"]');
  await expect(page.locator('#stage .node')).toHaveCount(7);
  await expect(page.locator('#mTitle')).toHaveText('高階');
  expect(errors).toEqual([]);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
