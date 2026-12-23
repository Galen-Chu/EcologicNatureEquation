// 大廳進度摘要：各存檔形狀 → 顯示文字（存檔形狀見各遊戲 view 的 storeSave）。
import { describe, expect, it } from 'vitest';
import { progressOf } from './home-progress';

describe('progressOf：各款存檔形狀', () => {
  it('solvedByTier 加總；零或不完整不出徽章', () => {
    expect(progressOf('xingzhen', { path: { solvedByTier: { l: 4, h: 2 } } })).toBe('已解 6 關');
    expect(progressOf('yinshui', { path: { solvedByTier: {} } })).toBeNull();
    expect(progressOf('cunluo', {})).toBeNull();
    expect(progressOf('oula', { path: { solvedByTier: { l: 'x' } } as never })).toBeNull();
  });
  it('翻牌／拼地：加總＋最佳星等', () => {
    expect(
      progressOf('fanpai', { path: { solvedByTier: { m: 3 }, bestStars: { m: 2, h: 1 } } }),
    ).toBe('已解 3 副・最好 ★2');
    expect(progressOf('pindi', { path: { solvedByTier: { l: 1 } } })).toBe('已解 1 副');
  });
  it('復育：路線進度＋星等加總', () => {
    expect(progressOf('fuyu', { path: { best: { 0: 3, 1: 2, 2: 0 } } })).toBe('路線 2/14・★5');
    expect(progressOf('fuyu', { path: { best: { 0: 0 } } })).toBeNull();
  });
  it('合成：關卡＋圖鑑（圖鑑總數來自 data）', () => {
    const n = progressOf('hecheng', { path: { cleared: ['a'], disc: ['sun', 'rain'] } })!;
    expect(n).toMatch(/^關卡 1\/6・圖鑑 2\/\d+$/);
    expect(progressOf('hecheng', { path: {} })).toBeNull();
  });
  it('其餘各款', () => {
    expect(progressOf('juzhen', { best: { first: 5 } })).toBe('首次答對 5/8');
    expect(progressOf('juzhen', { best: { first: 0 } })).toBeNull();
    expect(progressOf('shuzhi', { path: { solved: 4 } })).toBe('已收集 4 幅風景');
    expect(progressOf('wujin', { path: { count: 57 } })).toBe('已答 57 題');
    expect(progressOf('heliu', { best: { l: 120, m: 90 } })).toBe('最高 120 分');
    expect(progressOf('tuishi', { best: { m: 9, h: 14 } })).toBe('最少 9 推');
    expect(progressOf('xunhuo', { best: { l: 0 } })).toBe('最少失誤 0');
    expect(progressOf('zhuanpan', { best: { h: 7 } })).toBe('最少 7 步');
  });
  it('未知 key 回 null', () => {
    expect(progressOf('nope', { best: { x: 1 } })).toBeNull();
  });
});
