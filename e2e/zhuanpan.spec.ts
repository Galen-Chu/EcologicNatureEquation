// 五元轉盤瀏覽器實玩測試（docs/08 §3 模式：提示解完＋無錯誤＋360px 不破版）
import { expect, test, type Page } from '@playwright/test';

const GAME = '/pages/zhuanpan.html';
const SUCCESS = '全部變成森林';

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
  await expect(page.locator('h1')).toHaveText('五元轉盤');
  await expect(page.locator('#wheel .w')).toHaveCount(9);
  expect(errors).toEqual([]);
});

test('各難度只靠提示能從頭解完', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto(GAME);
  for (const t of ['l', 'm', 'h']) {
    await page.click(`#app .seg [data-t="${t}"]`);
    const n = t === 'l' ? 9 : t === 'm' ? 16 : 25;
    await expect(page.locator('#wheel .w')).toHaveCount(n);
    for (let i = 0; i < 80; i++) {
      if ((await page.locator('#msg').textContent())?.includes(SUCCESS)) break;
      await page.click('#hintBtn');
    }
    await expect(page.locator('#msg')).toContainText(SUCCESS);
  }
  expect(errors).toEqual([]);
});

test('點擊遊玩會更新已按次數', async ({ page }) => {
  await page.goto(GAME);
  await page.locator('#wheel .w').first().click();
  await expect(page.locator('#moves')).toHaveText('1');
});

test('復原與重來', async ({ page }) => {
  await page.goto(GAME);
  await page.locator('#wheel .w').first().click();
  await page.locator('#wheel .w').nth(1).click();
  await expect(page.locator('#moves')).toHaveText('2');
  await page.click('#undoBtn');
  await expect(page.locator('#moves')).toHaveText('1');
  await page.click('#resetBtn');
  await expect(page.locator('#moves')).toHaveText('0');
});

test('鍵盤可操作：方向鍵移動、Enter 按下、Z 復原', async ({ page }) => {
  await page.goto(GAME);
  const first = page.locator('#wheel .w').first();
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('#moves')).toHaveText('1');
  await page.keyboard.press('z');
  await expect(page.locator('#moves')).toHaveText('0');
});

test('手機 360px 不出現水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(GAME);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});

test('深淺色主題切換可用', async ({ page }) => {
  await page.goto(GAME);
  const root = page.locator('html');
  await page.click('#themeBtn');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.click('#themeBtn');
  await expect(root).toHaveAttribute('data-theme', 'dark');
});
