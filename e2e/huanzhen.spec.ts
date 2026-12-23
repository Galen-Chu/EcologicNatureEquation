// 五元環陣瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/huanzhen.html';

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
  await expect(page.locator('h1')).toHaveText('五元環陣');
  await expect(page.locator('#stage .node')).toHaveCount(4); // 初階 4 格
  await expect(page.locator('#stage .node.lock')).toHaveCount(1);
  await expect(page.locator('#stage .core .tok')).not.toHaveCount(0);
  expect(errors).toEqual([]);
});

test('只靠提示完成一陣', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (let i = 0; i < 8; i++) {
    if (await page.locator('#msg').textContent().then((t) => t?.includes('全部到齊'))) break;
    await page.click('#hintBtn');
    await page.waitForTimeout(150);
  }
  await expect(page.locator('#msg')).toContainText('全部到齊', { timeout: 3000 });
  expect(errors).toEqual([]);
});

test('放置後邊上出現產物、陣心點亮', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#below [data-tray]');
  await page.locator('#stage .node:not(.lock):not(.full)').first().click();
  await expect(page.locator('#stage .node.full')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('難度切換到高階：六格無固定', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#tiers button[data-t="h"]');
  await expect(page.locator('#stage .node')).toHaveCount(6);
  await expect(page.locator('#stage .node.lock')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});
