// 五元合成：規則、求解器、手作關卡驗證（docs/08；本款為固定題組，無隨機批次）。
import { describe, expect, it } from 'vitest';
import { ELEMENTS } from '../../core/elements';
import { batchValidate } from '../../core/game';
import { hecheng } from './module';
import { LEVELS } from './levels';
import { generate, init, status, step } from './rules';
import { reachableFromBase, solve } from './solver';

describe('求解器與關卡驗證', () => {
  it('六關都可解，最短步數與設計一致', () => {
    const expectedPar = [1, 1, 3, 3, 3, 3];
    LEVELS.forEach((L, i) => {
      const path = solve(L.inv, L.target);
      expect(path, `第 ${i + 1} 關「${L.name}」應可解`).not.toBeNull();
      expect(path!.length, `第 ${i + 1} 關最短步數`).toBe(expectedPar[i]);
    });
  });
  it('verify 全數通過（batchValidate 腳手架）', () => {
    for (const tier of ['0', '1', '2', '3', '4', '5']) {
      const rep = batchValidate(hecheng, tier, ['fixed']);
      expect(rep.failed).toBe(0);
    }
  });
  it('背包被誘餌消耗完時求解器正確回報無解', () => {
    // 第 5 關「蝴蝶」：把兩個太陽都燒掉（sun+sun=fire）就做不出蝴蝶
    expect(solve({ fire: 1, rain: 1, forest: 1 }, 'butterfly')).toBeNull();
  });
});

describe('提示：只靠提示能解完六關', () => {
  it('沿提示的組合一路合成到目標', () => {
    LEVELS.forEach((L, i) => {
      let s = init(generate(String(i)));
      let combines = 0;
      while (status(s) === 'playing') {
        const h = hecheng.hint(s);
        expect(h, `第 ${i + 1} 關提示不應中斷`).not.toBeNull();
        s = step(s, h!.action);
        // 補上第二個元素與合成
        const path = solve(s.inv, L.target);
        s = step(s, { type: 'pick', id: path![0].b });
        s = step(s, { type: 'combine' });
        combines++;
        if (combines > 8) throw new Error(`第 ${i + 1} 關提示步數異常`);
      }
      expect(status(s)).toBe('won');
      expect(combines).toBe(solve(L.inv, L.target)!.length);
    });
  });
});

describe('規則', () => {
  it('沒有配方不消耗元素', () => {
    let s = init(generate('0')); // sun:1 sea:1 → cloud
    s = step(s, { type: 'pick', id: 'sea' });
    s = step(s, { type: 'pick', id: 'sea' }); // 只有 1 個 → 被拒
    expect(s.sel).toEqual(['sea']);
    s = step(s, { type: 'reset' });
    s = step(s, { type: 'pick', id: 'sun' });
    s = step(s, { type: 'pick', id: 'sun' }); // 同上被拒
    expect(s.sel).toEqual(['sun']);
  });
  it('同元素需要兩個才能自合（雨＋雨＝河）', () => {
    let s = init(generate('3')); // rain:2 ...
    s = step(s, { type: 'pick', id: 'rain' });
    s = step(s, { type: 'pick', id: 'rain' });
    s = step(s, { type: 'combine' });
    expect(s.inv.rain).toBe(0);
    expect(s.inv.river).toBe(1);
  });
  it('復原一步回到前一個背包', () => {
    let s = init(generate('0'));
    s = step(s, { type: 'pick', id: 'sun' });
    s = step(s, { type: 'pick', id: 'sea' });
    s = step(s, { type: 'combine' });
    expect(s.done).toBe(true);
    s = step(s, { type: 'undo' });
    expect(s.done).toBe(false);
    expect(s.inv).toEqual({ sun: 1, sea: 1 });
  });
  it('卡關偵測：資源用盡回報 stuck', () => {
    let s = init(generate('1')); // sun rain earth
    s = step(s, { type: 'pick', id: 'rain' });
    s = step(s, { type: 'pick', id: 'earth' });
    s = step(s, { type: 'combine' }); // mud——做不出 rainbow
    expect(status(s)).toBe('stuck');
  });
});

describe('自由實驗與圖鑑', () => {
  it('圖鑑可從基本元素推導出全部 22 種', () => {
    const reach = reachableFromBase();
    expect(reach.size).toBe(ELEMENTS.length);
    for (const e of ELEMENTS) expect(reach.has(e.id)).toBe(true);
  });
  it('自由實驗不消耗元素且持續發現', () => {
    let s = init(generate('sandbox'), ['sun', 'rain', 'forest', 'earth', 'sea']);
    const before = { ...s.inv };
    s = step(s, { type: 'pick', id: 'sun' });
    s = step(s, { type: 'pick', id: 'sea' });
    s = step(s, { type: 'combine' });
    expect(s.inv).toEqual(before); // 無限：不扣
    expect(s.disc.has('cloud')).toBe(true);
    expect(status(s)).toBe('playing');
  });
});
