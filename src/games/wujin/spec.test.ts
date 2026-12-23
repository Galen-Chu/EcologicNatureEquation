// 五元無盡：出題器檢查（原型內建面板的自動版）、重現性、自動難度（docs/08 §3）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString } from '../../core/rng';
import { wujin } from './module';
import { make, type Tier } from './generator';
import { freshStats, init, status, step, tierNow } from './rules';

const N = process.env.FULL_BATCH === '1' ? 300 : 60;
const TIERS: Tier[] = ['l', 'm', 'h'];

describe('出題器檢查（批次驗證）', () => {
  for (const t of TIERS) {
    it(`${t} 難度 ${N} 題：結構全過、選項唯一、可重現`, () => {
      const seeds = Array.from({ length: N }, (_, i) => `w${t}${i}`);
      const rep = batchValidate(wujin, t, seeds);
      expect(rep.failed, rep.failures.map((f) => f.reason).join(';')).toBe(0);
    });
  }
  it(`題目重複率合理（${N} 題中不重複 ≥ 一半）`, () => {
    for (const t of TIERS) {
      const keys = new Set<string>();
      let tries = 0;
      for (let i = 0; i < N; i++) {
        const q = make(t, `dup${t}${i}`);
        keys.add(JSON.stringify(q.rows));
        tries += q.tries;
      }
      expect(keys.size, `${t} 不重複題數`).toBeGreaterThanOrEqual(Math.floor(N / 2));
      expect(tries / N).toBeLessThan(50); // 平均重試應遠低於上限
    }
  });
});

describe('重現性與迴歸', () => {
  it('同種子＝同題目（題面、選項、顯示順序）', () => {
    for (const t of TIERS) {
      const a = make(t, 'same1');
      const b = make(t, 'same1');
      expect(a.rows).toEqual(b.rows);
      expect(a.opts).toEqual(b.opts);
      expect(a.order).toEqual(b.order);
      expect(a.rule).toBe(b.rule);
    }
  });
  it('迴歸種子的題目指紋不變', () => {
    const reg = JSON.parse(
      readFileSync(fileURLToPath(new URL('./regression.json', import.meta.url)), 'utf8'),
    ) as Record<string, string>;
    for (const [key, want] of Object.entries(reg)) {
      const [t, seed] = key.split(':');
      const lv = make(t as Tier, seed);
      const fp = hashString(JSON.stringify([lv.rows, lv.order]));
      expect(fp, key).toBe(want);
    }
  });
});

describe('玩法規則', () => {
  it('答錯標記、答對計分、答對後 done', () => {
    let s = init(make('l', 'p1'));
    const wrongIdx = s.level.order.findIndex((k) => k !== 0);
    s = step(s, { type: 'choose', opt: s.level.order[wrongIdx] });
    expect(s.wrong.length).toBe(1);
    expect(s.stats.solved).toBe(0);
    s = step(s, { type: 'choose', opt: 0 });
    expect(s.done).toBe(true);
    expect(s.stats.solved).toBe(1);
    expect(s.stats.first).toBe(0); // 答錯過 → 非一次答對
    expect(status(s)).toBe('won');
  });
  it('自動模式：連續 3 題一次答對升級、連續 2 題非一次答對降級', () => {
    let s = init(make('l', 'a1'), 'auto', freshStats(), 1);
    // 每升一級需連續 3 題一次答對：l → m → h 共 6 題
    for (let i = 0; i < 6; i++) {
      s = init(make(s.stats.lv, `up${i}`), 'auto', s.stats, s.count + 1);
      s = step(s, { type: 'choose', opt: 0 });
    }
    expect(s.stats.lv).toBe('h');
    expect(s.note).toContain('升到高階');
    // 兩題答錯後才答對：h → m
    for (let i = 0; i < 2; i++) {
      s = init(make(s.stats.lv, `dn${i}`), 'auto', s.stats, s.count + 1);
      const w = s.level.order.find((k) => k !== 0)!;
      s = step(s, { type: 'choose', opt: w });
      s = step(s, { type: 'choose', opt: 0 });
    }
    expect(s.stats.lv).toBe('m');
    expect(s.note).toContain('回到中階');
    expect(tierNow(s)).toBe('m');
  });
  it('跳過重置連續答對；重設統計回到初始', () => {
    let s = init(make('l', 'sk1'), 'auto', freshStats(), 1);
    s = step(s, { type: 'choose', opt: 0 });
    expect(s.stats.streak).toBe(1);
    s = step(s, { type: 'skip' });
    expect(s.stats.streak).toBe(0);
    s = step(s, { type: 'resetStats' });
    expect(s.stats).toEqual(freshStats());
  });
});

describe('只靠提示＋作答能連續解題', () => {
  it('每個難度各 5 題：提示→答對→下一題', () => {
    for (const t of TIERS) {
      let s = init(make(t, `${t}play`), 'auto', freshStats(), 1);
      for (let i = 0; i < 5; i++) {
        s = init(make(t, `${t}play${i}`), s.mode, s.stats, s.count + 1);
        const h = wujin.hint(s);
        expect(h, `${t} 第 ${i + 1} 題提示不應中斷`).not.toBeNull();
        s = step(s, h!.action);
        s = step(s, { type: 'choose', opt: 0 });
        expect(s.done, `${t} 第 ${i + 1} 題應可答對`).toBe(true);
      }
      expect(s.stats.solved).toBe(5);
      expect(s.stats.first).toBe(5);
    }
  });
});
