import { describe, expect, it } from 'vitest';
import {
  BASE_IDS,
  CYCLE,
  composition,
  cycleNext,
  cyclePrev,
  isClashPair,
  isGeneratePair,
  isTerminal,
  react,
  validateData,
} from './elements';
import { deriveNum, hashString, makeRng, seedToNum } from './rng';
import { loadSave, storeSave } from './storage';

describe('資料驗證（docs/08 §1）', () => {
  it('validateData 無問題', () => {
    expect(validateData()).toEqual([]);
  });
  it('配方對稱且涵蓋基本組合', () => {
    expect(react('sun', 'sea')).toBe('cloud');
    expect(react('sea', 'sun')).toBe('cloud');
    expect(react('rain', 'rain')).toBe('river');
    expect(react('sea', 'sea')).toBeNull();
    expect(react('forest', 'forest')).toBeNull();
    expect(react('sea', 'rain')).toBeNull();
  });
  it('成分以第一條配方展開', () => {
    expect(composition('thunder')).toEqual(['sun', 'sea', 'rain']);
    expect(composition('snow')).toEqual(['sun', 'sea', 'forest', 'earth']);
    expect(composition('sun')).toEqual(['sun']);
  });
  it('已知陷阱：蝴蝶與新芽成分完全相同', () => {
    expect([...composition('butterfly')].sort()).toEqual([...composition('sprout')].sort());
  });
  it('末端元素清單', () => {
    for (const id of ['island', 'mushroom', 'garden', 'oasis', 'butterfly']) expect(isTerminal(id)).toBe(true);
    for (const id of ['cloud', 'river', 'fire', 'sprout']) expect(isTerminal(id)).toBe(false);
  });
});

describe('生態循環', () => {
  it('順序與循環步進', () => {
    expect(CYCLE).toEqual(['sun', 'sea', 'rain', 'earth', 'forest']);
    expect(cycleNext('sun')).toBe('sea');
    expect(cycleNext('forest')).toBe('sun');
    expect(cyclePrev('forest')).toBe('earth');
  });
  it('相生 5 對、相衝 5 對', () => {
    const ids = BASE_IDS;
    let gen = 0;
    let clash = 0;
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        if (isGeneratePair(ids[i], ids[j])) gen++;
        else if (isClashPair(ids[i], ids[j])) clash++;
      }
    expect(gen).toBe(5);
    expect(clash).toBe(5);
  });
});

describe('種子亂數', () => {
  it('同種子同序列（可重現）', () => {
    const a = makeRng(12345);
    const b = makeRng(12345);
    for (let i = 0; i < 10; i++) expect(a.f()).toBe(b.f());
  });
  it('不同種子序列不同', () => {
    const a = makeRng(1);
    const b = makeRng(2);
    expect(a.f()).not.toBe(b.f());
  });
  it('int 在範圍內', () => {
    const r = makeRng(99);
    for (let i = 0; i < 1000; i++) {
      const v = r.int(3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(7);
    }
  });
  it('shuf 保留元素、deriveNum 隨 attempt 改變', () => {
    const r = makeRng(7);
    const s = r.shuf([1, 2, 3, 4, 5]);
    expect([...s].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(deriveNum(100, 1)).not.toBe(deriveNum(100, 2));
    expect(seedToNum('zz')).toBe(Number.parseInt('zz', 36));
  });
  it('hashString 穩定', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(hashString('abc')).not.toBe(hashString('abd'));
  });
});

describe('存檔', () => {
  it('讀寫與毀損退回', () => {
    const mem = new Map<string, string>();
    (globalThis as Record<string, unknown>).localStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    };
    storeSave('test', { lastTier: 'm', best: { m: 12 } });
    expect(loadSave('test')).toEqual({ lastTier: 'm', best: { m: 12 } });
    mem.set('five.broken.v1', '{oops');
    expect(loadSave('broken')).toEqual({});
  });
});
