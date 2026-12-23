// 五元引水：構造可解、重現性、旋轉規則（docs/08 §3）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString } from '../../core/rng';
import { yinshui } from './module';
import { flow, generate, rot, type Tier } from './generator';
import { check, init, isField, status, step } from './rules';

const N = process.env.FULL_BATCH === '1' ? 300 : 60;
const TIERS: Tier[] = ['l', 'm', 'h'];

describe('構造可解（批次驗證）', () => {
  for (const t of TIERS) {
    it(`${t} 難度 ${N} 片田：解全通無漏、起始為旋轉`, () => {
      const seeds = Array.from({ length: N }, (_, i) => `ys${t}${i}`);
      const rep = batchValidate(yinshui, t, seeds);
      expect(rep.failed, rep.failures.map((f) => f.reason).join(';')).toBe(0);
    }, 600_000);
  }
  it('規格隨難度', () => {
    expect(generate('l', 'st1').n).toBe(4);
    expect(generate('m', 'st1').n).toBe(5);
    expect(generate('h', 'st1').n).toBe(6);
    expect(generate('h', 'st2').locks.length).toBe(3);
    expect(generate('l', 'st2').locks.length).toBe(0);
  });
});

describe('重現性與迴歸', () => {
  it('同種子＝同田', () => {
    for (const t of TIERS) {
      const a = generate(t, 'same11');
      const b = generate(t, 'same11');
      expect(a.sol).toEqual(b.sol);
      expect(a.start).toEqual(b.start);
      expect(a.src).toBe(b.src);
    }
  });
  it('迴歸種子的田指紋不變', () => {
    const reg = JSON.parse(
      readFileSync(fileURLToPath(new URL('./regression.json', import.meta.url)), 'utf8'),
    ) as Record<string, string>;
    for (const [key, want] of Object.entries(reg)) {
      const [t, seed] = key.split(':');
      const lv = generate(t as Tier, seed);
      const fp = hashString(JSON.stringify([lv.sol, lv.start, lv.src, lv.locks]));
      expect(fp, key).toBe(want);
    }
  });
});

describe('旋轉與水流規則', () => {
  it('rot：順轉四次回原位；逆轉＝順轉三次', () => {
    expect(rot(0b1001, 4)).toBe(0b1001);
    expect(rot(0b0001, 1)).toBe(0b0010);
    expect(rot(0b0001, 3)).toBe(rot(0b0001, 7));
  });
  it('旋轉會計次；水源與固定管不可轉', () => {
    let s = init(generate('h', 'tr1'));
    const movable = s.cur.findIndex((_, i) => i !== s.level.src && !s.level.locks.includes(i));
    const before = s.cur[movable];
    s = step(s, { type: 'turn', i: movable, k: 1 });
    expect(s.turns).toBe(1);
    expect(s.cur[movable]).not.toBe(before);
    const s2 = step(s, { type: 'turn', i: s.level.src, k: 1 });
    expect(s2).toBe(s);
  });
  it('flow：解全濕無漏；打亂的起始有漏或未全濕', () => {
    const lv = generate('m', 'fl1');
    const F = flow(lv.n, lv.sol, lv.src);
    expect(F.wet.size).toBe(lv.n * lv.n);
    expect(F.leaks).toBe(0);
    const F2 = flow(lv.n, lv.start, lv.src);
    expect(F2.wet.size < lv.n * lv.n || F2.leaks > 0).toBe(true);
  });
  it('農田＝葉節點且至少一塊', () => {
    const s = init(generate('l', 'fd1'));
    const fields = s.cur.map((_, i) => i).filter((i) => isField(s, i));
    expect(fields.length).toBeGreaterThanOrEqual(1);
  });
});

describe('只靠提示能解完（三難度各 2 片）', () => {
  it('每片重複提示直到全通', () => {
    for (const t of TIERS) {
      for (let k = 0; k < 2; k++) {
        let s = init(generate(t, `hs${t}${k}`));
        let guard = 0;
        while (status(s) !== 'won') {
          const h = yinshui.hint(s);
          expect(h, `${t} 提示不應中斷`).not.toBeNull();
          s = step(s, h!.action);
          if (++guard > 40) throw new Error(`${t} 提示步數異常`);
        }
        expect(s.cur).toEqual(s.level.sol);
        expect(check(s)!.ok).toBe(true);
      }
    }
  });
});
