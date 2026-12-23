// 五元翻牌瀏覽器實玩測試（docs/08 §3）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/fanpai.html';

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
  await expect(page.locator('h1')).toHaveText('五元翻牌');
  await expect(page.locator('#deck .card')).toHaveCount(12); // 初階 5 組＋2 枯葉
  await expect(page.locator('#got .ord')).not.toHaveCount(0); // 訂單
  await expect(page.locator('#recipes li')).toHaveCount(5);
  expect(errors).toEqual([]);
});

test('翻兩張成對消失、計數更新', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  const [ia, ib] = await firstRecipePair(page);
  await page.locator(`#deck .card[data-i="${ia}"]`).click();
  await expect(page.locator(`#deck .card[data-i="${ia}"]`)).toHaveClass(/up/);
  await page.locator(`#deck .card[data-i="${ib}"]`).click();
  await expect(page.locator('#deck .card.gone')).toHaveCount(2);
  await expect(page.locator('#pairs')).toHaveText('1 / 5');
  await expect(page.locator('#moves')).toHaveText('1');
  await expect(page.locator('#msg')).toContainText('＋');
  expect(errors).toEqual([]);
});

test('偷看一眼：全部亮起再蓋回、計次', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#hintBtn');
  await expect(page.locator('#deck .card.up')).toHaveCount(12);
  await expect(page.locator('#peeks')).toHaveText('1');
  await page.waitForTimeout(1200);
  await expect(page.locator('#deck .card.up')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('偷看後照訂單配完全部（提示到完成）', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#hintBtn');
  await page.waitForTimeout(1100);
  const lines = await page.locator('#recipes li').allTextContents();
  const names = await page.locator('#deck .card small').allTextContents();
  const used = new Set<number>();
  for (const line of lines) {
    const m = line.match(/^(.+?)＝(.+?)＋(.+)$/)!;
    const [, , a, b] = m;
    const ia = names.findIndex((n, k) => n === a && !used.has(k));
    const ib = names.findIndex((n, k) => n === b && !used.has(k) && k !== ia);
    expect(ia, `找不到 ${a}`).toBeGreaterThanOrEqual(0);
    expect(ib, `找不到 ${b}`).toBeGreaterThanOrEqual(0);
    used.add(ia);
    used.add(ib);
    await page.locator(`#deck .card[data-i="${ia}"]`).click();
    await page.locator(`#deck .card[data-i="${ib}"]`).click();
  }
  await expect(page.locator('#deck .card.gone')).toHaveCount(10);
  await expect(page.locator('#pairs')).toHaveText('5 / 5');
  await expect(page.locator('#msg')).toContainText('全部配完');
  await expect(page.locator('#msg')).toContainText('★★'); // 用過偷看 → 二星
  expect(errors).toEqual([]);
});

test('難度切換到高階：20 張牌', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  await page.click('#tiers button[data-t="h"]');
  await expect(page.locator('#deck .card')).toHaveCount(20);
  await expect(page.locator('#recipes li')).toHaveCount(9);
  await expect(page.locator('#title')).toContainText('20 張牌');
  expect(errors).toEqual([]);
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});

/** 從畫面讀第一條配方，找出對應兩張牌的索引 */
async function firstRecipePair(page: Page): Promise<[number, number]> {
  const line = (await page.locator('#recipes li').first().textContent())!;
  const m = line.match(/^(.+?)＝(.+?)＋(.+)$/)!;
  const [, , a, b] = m;
  const names = await page.locator('#deck .card small').allTextContents();
  const ia = names.findIndex((n) => n === a);
  const ib = names.findIndex((n, k) => n === b && k !== ia);
  return [ia, ib];
}
