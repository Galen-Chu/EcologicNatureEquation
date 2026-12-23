// 五元村落：唯一解、重現性、玩法規則（docs/08 §3；推理類須唯一解）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString } from '../../core/rng';
import { cunluo } from './module';
import { count, generate, type Tier } from './generator';
import { init, isSolved, status, step } from './rules';

const N = process.env.FULL_BATCH === '1' ? 300 : 60;
const TIERS: Tier[] = ['l', 'm', 'h'];

describe('唯一解（批次驗證）', () => {
  for (const t of TIERS) {
    it(`${t} 難度 ${N} 村：線索解數恰為 1 且無多餘線索`, () => {
      const seeds = Array.from({ length: N }, (_, i) => `cl${t}${i}`);
      const rep = batchValidate(cunluo, t, seeds);
      expect(rep.failed, rep.failures.map((f) => f.reason).join(';')).toBe(0);
    }, 600_000);
  }
  it('戶數與類別數隨難度', () => {
    expect(generate('l', 'st1').k).toBe(3);
    expect(generate('m', 'st1').k).toBe(4);
    expect(generate('h', 'st1').k).toBe(5);
    expect(generate('l', 'st2').C).toBe(2);
    expect(generate('h', 'st2').C).toBe(3);
  });
});

describe('重現性與迴歸', () => {
  it('同種子＝同村', () => {
    for (const t of TIERS) {
      const a = generate(t, 'same10');
      const b = generate(t, 'same10');
      expect(a.sol).toEqual(b.sol);
      expect(a.clues).toEqual(b.clues);
      expect(a.vals).toEqual(b.vals);
    }
  });
  it('迴歸種子的村指紋不變', () => {
    const reg = JSON.parse(
      readFileSync(fileURLToPath(new URL('./regression.json', import.meta.url)), 'utf8'),
    ) as Record<string, string>;
    for (const [key, want] of Object.entries(reg)) {
      const [t, seed] = key.split(':');
      const lv = generate(t as Tier, seed);
      const fp = hashString(JSON.stringify([lv.vals, lv.sol, lv.clues]));
      expect(fp, key).toBe(want);
    }
  });
});

describe('玩法規則', () => {
  it('填值會把同列重複的值搬走', () => {
    let s = init(generate('l', 'mv3'));
    s = step(s, { type: 'set', c: 0, x: 0, v: 0 });
    s = step(s, { type: 'set', c: 0, x: 1, v: 0 });
    expect(s.ent[0][0]).toBe(-1);
    expect(s.ent[0][1]).toBe(0);
  });
  it('檢查標紅錯格；清空復原', () => {
    let s = init(generate('l', 'ck2'));
    s = step(s, { type: 'set', c: 0, x: 0, v: 0 });
    // 若剛好填對（sol[0][0]===0），再填一格錯的
    if (s.level.sol[0][0] === 0) s = step(s, { type: 'set', c: 0, x: 1, v: 1 === s.level.sol[0][1] ? 2 : 1 });
    s = step(s, { type: 'check' });
    // 至少一格錯或全對（視隨機），斷言 wrong 與實際一致
    let bad = 0;
    s.ent.forEach((row, c) =>
      row.forEach((v, x) => {
        if (v >= 0 && s.level.sol[c][v] !== x) bad++;
      }),
    );
    expect(s.wrong.size).toBe(bad);
    s = step(s, { type: 'clear' });
    expect(s.ent.every((r) => r.every((v) => v === -1))).toBe(true);
  });
  it('count：拿掉全部線索後多解', () => {
    const lv = generate('m', 'ec2');
    expect(count(lv.k, lv.C, [], 2)).toBe(2);
  });
});

describe('只靠提示能解完（三難度各 2 村）', () => {
  it('每村重複提示直到全村正確', () => {
    for (const t of TIERS) {
      for (let k = 0; k < 2; k++) {
        let s = init(generate(t, `hs${t}${k}`));
        let guard = 0;
        while (status(s) !== 'won') {
          const h = cunluo.hint(s);
          expect(h, `${t} 提示不應中斷`).not.toBeNull();
          s = step(s, h!.action);
          if (++guard > 16) throw new Error(`${t} 提示步數異常`);
        }
        expect(isSolved(s)).toBe(true);
      }
    }
  });
});
