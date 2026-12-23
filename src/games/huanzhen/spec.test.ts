// 五元環陣：構造可解、重現性、玩法規則（docs/08 §3）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString } from '../../core/rng';
import { huanzhen } from './module';
import { generate, productsOf, type Tier } from './generator';
import { check, init, status, step } from './rules';

const N = process.env.FULL_BATCH === '1' ? 300 : 60;
const TIERS: Tier[] = ['l', 'm', 'h'];

describe('構造可解（批次驗證）', () => {
  for (const t of TIERS) {
    it(`${t} 難度 ${N} 陣：解的產物＝陣心、無死對、結構完整`, () => {
      const seeds = Array.from({ length: N }, (_, i) => `h${t}${i}`);
      const rep = batchValidate(huanzhen, t, seeds);
      expect(rep.failed, rep.failures.map((f) => f.reason).join(';')).toBe(0);
    });
  }
  it('環大小與固定格數隨難度', () => {
    expect(generate('l', 'st1').n).toBe(4);
    expect(generate('m', 'st1').n).toBe(5);
    expect(generate('h', 'st1').n).toBe(6);
    expect(generate('l', 'st2').locked.filter(Boolean).length).toBe(1);
    expect(generate('h', 'st2').locked.filter(Boolean).length).toBe(0);
  });
});

describe('重現性與迴歸', () => {
  it('同種子＝同陣', () => {
    for (const t of TIERS) {
      const a = generate(t, 'same3');
      const b = generate(t, 'same3');
      expect(a.sol).toEqual(b.sol);
      expect(a.target).toEqual(b.target);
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
      const fp = hashString(JSON.stringify([lv.sol, lv.target, lv.locked, lv.tray]));
      expect(fp, key).toBe(want);
    }
  });
});

describe('玩法規則', () => {
  it('產物顯示：填滿後每邊有產物或 dead；未填滿為 null', () => {
    const s = init(generate('l', 'pr1'));
    expect(productsOf(s.nodes, s.level.n).every((x) => x === null || x === 'dead' || typeof x === 'string')).toBe(true);
    const full = { ...s, nodes: [...s.level.sol] };
    expect(productsOf(full.nodes, s.level.n).every((x) => x && x !== 'dead')).toBe(true);
  });
  it('多解題：環狀旋轉解也過', () => {
    const lv = generate('m', 'rt1');
    const rot = [...lv.sol.slice(1), lv.sol[0]]; // 旋轉一格仍是有效解
    const s = { ...init(lv), nodes: rot };
    expect(status(s)).toBe('won');
  });
  it('放錯產物會被 check 抓出', () => {
    const lv = generate('l', 'bad1');
    let s = init(lv);
    // 全部放同一種元素（若可行）→ 幾乎必錯
    const anyId = lv.sol[0];
    s = { ...s, nodes: lv.sol.map((_, i) => (lv.locked[i] ? lv.sol[i] : anyId)) };
    const c = check(s);
    expect(c === null || c.ok === false).toBe(true);
  });
});

describe('只靠提示能解完（三難度各 3 陣）', () => {
  it('每陣重複提示直到陣心到齊', () => {
    for (const t of TIERS) {
      for (let k = 0; k < 3; k++) {
        let s = init(generate(t, `hs${t}${k}`));
        let guard = 0;
        while (status(s) !== 'won') {
          const h = huanzhen.hint(s);
          expect(h, `${t} 提示不應中斷`).not.toBeNull();
          s = step(s, h!.action);
          if (++guard > 10) throw new Error(`${t} 提示步數異常`);
        }
        expect(check(s)!.ok).toBe(true);
      }
    }
  });
});
