// 五元平衡：唯一解、重現性、玩法規則（docs/08 §3；推理類須唯一解）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString } from '../../core/rng';
import { ELEMENTS, composition } from '../../core/elements';
import { pingheng } from './module';
import { ITEMS, allSolutions, countFill, generate, type Tier } from './generator';
import { check, init, status, step } from './rules';

const N = process.env.FULL_BATCH === '1' ? 300 : 60;
const TIERS: Tier[] = ['l', 'm', 'h'];

describe('窮舉基礎', () => {
  it('可用元素＝成分無重複者（16 種）', () => {
    expect(ITEMS.length).toBe(16);
    expect(ITEMS).toContain('thunder');
    expect(ITEMS).toContain('snow');
    expect(ITEMS).toContain('garden');
    // 成分有重複者（river=rain+rain）不可用
    expect(ITEMS).not.toContain('river');
    for (const id of ITEMS) expect(new Set(composition(id)).size).toBe(composition(id).length);
    expect(ITEMS.length + 6).toBe(ELEMENTS.length); // 22-16
  });
  it('平衡方陣總數＝228（允許重複元素）', () => {
    expect(allSolutions().length).toBe(228);
  });
});

describe('唯一解（批次驗證）', () => {
  for (const t of TIERS) {
    it(`${t} 難度 ${N} 陣：托盤完成數恰為 1`, () => {
      const seeds = Array.from({ length: N }, (_, i) => `b${t}${i}`);
      const rep = batchValidate(pingheng, t, seeds);
      expect(rep.failed, rep.failures.map((f) => f.reason).join(';')).toBe(0);
    });
  }
  it('線索與干擾數隨難度', () => {
    expect(generate('l', 'st1').spare).toBe(0);
    expect(generate('m', 'st1').spare).toBe(2);
    expect(generate('h', 'st1').spare).toBe(3);
  });
});

describe('重現性與迴歸', () => {
  it('同種子＝同陣', () => {
    for (const t of TIERS) {
      const a = generate(t, 'same6');
      const b = generate(t, 'same6');
      expect(a.sol).toEqual(b.sol);
      expect(a.lock).toEqual(b.lock);
      expect(a.tray).toEqual(b.tray);
    }
  });
  it('迴歸種子的陣指紋不變', () => {
    const reg = JSON.parse(
      readFileSync(fileURLToPath(new URL('./regression.json', import.meta.url)), 'utf8'),
    ) as Record<string, string>;
    for (const [key, want] of Object.entries(reg)) {
      const [t, seed] = key.split(':');
      const lv = generate(t as Tier, seed);
      const fp = hashString(JSON.stringify([lv.sol, lv.lock, lv.tray]));
      expect(fp, key).toBe(want);
    }
  });
});

describe('玩法規則', () => {
  it('解填滿即六線平衡；放錯會被 check 抓出', () => {
    const lv = generate('l', 'ck1');
    const s = { ...init(lv), nodes: [...lv.sol] };
    expect(status(s)).toBe('won');
    const idx = lv.sol.findIndex((_, i) => !lv.lock[i]);
    const wrong = ITEMS.find((x) => x !== lv.sol[idx])!;
    const s2 = { ...init(lv), nodes: lv.sol.map((v, i) => (i === idx ? wrong : v)) };
    const c = check(s2);
    expect(c === null || c.ok === false).toBe(true);
  });
  it('拿回與放置保持托盤計數', () => {
    let s = init(generate('m', 'pl2'));
    const free = s.nodes.findIndex((v, i) => !s.level.lock[i] && !v);
    const trayIdx = s.tray.findIndex((x) => x !== null);
    s = step(s, { type: 'select', tray: trayIdx });
    s = step(s, { type: 'place', node: free });
    expect(s.nodes[free]).not.toBeNull();
    s = step(s, { type: 'place', node: free });
    expect(s.nodes[free]).toBeNull();
  });
});

describe('只靠提示能解完（三難度各 3 陣）', () => {
  it('每陣重複提示直到六線平衡', () => {
    for (const t of TIERS) {
      for (let k = 0; k < 3; k++) {
        let s = init(generate(t, `hs${t}${k}`));
        let guard = 0;
        while (status(s) !== 'won') {
          const h = pingheng.hint(s);
          expect(h, `${t} 提示不應中斷`).not.toBeNull();
          s = step(s, h!.action);
          if (++guard > 10) throw new Error(`${t} 提示步數異常`);
        }
        expect(check(s)!.ok).toBe(true);
      }
    }
  });
});

describe('產生器輔助', () => {
  it('countFill：清一格後含干擾品仍唯一；只剩干擾品則無解', () => {
    const lv = generate('m', 'cf1');
    const grid = lv.sol.map((v, i) => (lv.lock[i] ? v : null));
    expect(countFill(grid, lv.tray)).toBe(1);
    const idx = lv.sol.findIndex((_v, i) => !lv.lock[i]);
    const withoutSol = lv.tray.filter((x) => x !== lv.sol[idx]);
    const grid1: (string | null)[] = [...lv.sol];
    grid1[idx] = null;
    expect(countFill(grid1, withoutSol.slice(0, lv.sol.filter((_, i) => !lv.lock[i]).length - 1))).toBe(0);
  });
});
