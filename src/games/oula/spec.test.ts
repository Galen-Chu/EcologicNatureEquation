// 五元歐拉：唯一解、重現性、玩法規則（docs/08 §3；推理類須唯一解）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString } from '../../core/rng';
import { oula } from './module';
import { eulerCount, generate, type Tier } from './generator';
import { badCells, check, init, status, step } from './rules';

const N = process.env.FULL_BATCH === '1' ? 300 : 60;
const TIERS: Tier[] = ['l', 'm', 'h'];

describe('唯一解（批次驗證）', () => {
  for (const t of TIERS) {
    const chunks = t === 'h' ? [N / 2, N / 2] : [N];
    chunks.forEach((cnt, ci) => {
      it(`${t} 難度 ${cnt} 陣（${ci + 1}/${chunks.length}）：線索完成數恰為 1`, () => {
        const seeds = Array.from({ length: cnt }, (_, i) => `eu${t}${ci * (N / 2) + i}`);
        const rep = batchValidate(oula, t, seeds);
        expect(rep.failed, rep.failures.map((f) => f.reason).join(';')).toBe(0);
      }, 600_000);
    });
  }
  it('n 與符號數隨難度', () => {
    expect(generate('l', 'st1').n).toBe(3);
    expect(generate('m', 'st1').n).toBe(4);
    expect(generate('h', 'st1').n).toBe(5);
    for (const t of TIERS) {
      const lv = generate(t, 'st2');
      expect(lv.syms.length).toBe(lv.n);
    }
  });
});

describe('重現性與迴歸', () => {
  it('同種子＝同陣', () => {
    for (const t of TIERS) {
      const a = generate(t, 'same7');
      const b = generate(t, 'same7');
      expect(a.sol).toEqual(b.sol);
      expect(a.giv).toEqual(b.giv);
      expect(a.syms).toEqual(b.syms);
    }
  });
  it('迴歸種子的陣指紋不變', () => {
    const reg = JSON.parse(
      readFileSync(fileURLToPath(new URL('./regression.json', import.meta.url)), 'utf8'),
    ) as Record<string, string>;
    for (const [key, want] of Object.entries(reg)) {
      const [t, seed] = key.split(':');
      const lv = generate(t as Tier, seed);
      const fp = hashString(JSON.stringify([lv.syms, lv.sol, lv.giv]));
      expect(fp, key).toBe(want);
    }
  });
});

describe('玩法規則', () => {
  it('同行重複會被標衝突', () => {
    const lv = generate('l', 'bd1');
    let s = init(lv);
    // 找一個 e 未固定的格子填入與同行已固定相同的元素 → bad
    const i = s.ent.findIndex((x) => x.e < 0);
    const row = Math.floor(i / lv.n);
    const fixedE = s.ent[lv.n * row + ((i % lv.n) ^ 1)].e;
    if (fixedE >= 0) {
      s = step(s, { type: 'select', cell: i });
      s = step(s, { type: 'setE', k: fixedE });
      expect(badCells(s).size).toBeGreaterThan(0);
    }
  });
  it('再點一次可清除；固定軸不可改', () => {
    const lv = generate('m', 'tg1');
    let s = init(lv);
    const i = s.ent.findIndex((x) => x.e < 0);
    s = step(s, { type: 'select', cell: i });
    s = step(s, { type: 'setE', k: 0 });
    expect(s.ent[i].e).toBe(0);
    s = step(s, { type: 'setE', k: 0 });
    expect(s.ent[i].e).toBe(-1);
    const j = s.ent.findIndex((_x, k) => lv.giv[k].e >= 0);
    s = step(s, { type: 'select', cell: j });
    const s2 = step(s, { type: 'setE', k: 0 });
    expect(s2).toBe(s);
  });
  it('eulerCount：拿掉全部線索後 3×3 仍有唯一解是不可能的（多解）', () => {
    const lv = generate('l', 'ec1');
    const empty = lv.sol.map(() => ({ e: -1, l: -1 }));
    expect(eulerCount(lv.n, empty, 2)).toBe(2); // 空盤多解，limit 截止
  });
});

describe('只靠提示能解完（三難度各 2 陣）', () => {
  it('每陣重複提示直到完成並顯示魔方陣', () => {
    for (const t of TIERS) {
      for (let k = 0; k < 2; k++) {
        let s = init(generate(t, `hs${t}${k}`));
        let guard = 0;
        while (status(s) !== 'won') {
          const h = oula.hint(s);
          expect(h, `${t} 提示不應中斷`).not.toBeNull();
          s = step(s, h!.action);
          if (++guard > 26) throw new Error(`${t} 提示步數異常`);
        }
        expect(s.done).toBe(true);
        expect(check(s)!.ok).toBe(true);
        expect(s.ent).toEqual(s.level.sol);
      }
    }
  });
});
