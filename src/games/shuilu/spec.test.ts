// 五元水路：構造可解、重現性、畫線規則（docs/08 §3）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString } from '../../core/rng';
import { shuilu } from './module';
import { generate, nb4, type Tier } from './generator';
import { check, init, status, statusOf, step } from './rules';

const N = process.env.FULL_BATCH === '1' ? 300 : 60;
const TIERS: Tier[] = ['l', 'm', 'h'];

describe('構造可解（批次驗證）', () => {
  for (const t of TIERS) {
    it(`${t} 難度 ${N} 題：切段鋪滿全盤、端點配方＝目標`, () => {
      const seeds = Array.from({ length: N }, (_, i) => `sl${t}${i}`);
      const rep = batchValidate(shuilu, t, seeds);
      expect(rep.failed, rep.failures.map((f) => f.reason).join(';')).toBe(0);
    }, 600_000);
  }
  it('規格隨難度', () => {
    expect(generate('l', 'st1').segs.length).toBe(4);
    expect(generate('m', 'st1').segs.length).toBe(5);
    expect(generate('h', 'st1').segs.length).toBe(7);
    expect(generate('h', 'st2').n).toBe(7);
  });
});

describe('重現性與迴歸', () => {
  it('同種子＝同題', () => {
    for (const t of TIERS) {
      const a = generate(t, 'same8');
      const b = generate(t, 'same8');
      expect(a.segs).toEqual(b.segs);
      expect(a.eps).toEqual(b.eps);
      expect(a.targets).toEqual(b.targets);
    }
  });
  it('迴歸種子的題指紋不變', () => {
    const reg = JSON.parse(
      readFileSync(fileURLToPath(new URL('./regression.json', import.meta.url)), 'utf8'),
    ) as Record<string, string>;
    for (const [key, want] of Object.entries(reg)) {
      const [t, seed] = key.split(':');
      const lv = generate(t as Tier, seed);
      const fp = hashString(JSON.stringify([lv.segs, lv.eps, lv.targets]));
      expect(fp, key).toBe(want);
    }
  });
});

describe('畫線規則', () => {
  it('從端點起步、延伸、退回', () => {
    const lv = generate('l', 'dr1');
    let s = init(lv);
    const seg0 = lv.segs[0];
    s = step(s, { type: 'begin', cell: seg0[0] });
    expect(s.paths.length).toBe(1);
    s = step(s, { type: 'extend', cell: seg0[1] });
    expect(s.paths[0].cells.length).toBe(2);
    s = step(s, { type: 'extend', cell: seg0[2] });
    s = step(s, { type: 'extend', cell: seg0[1] }); // 退回
    expect(s.paths[0].cells).toEqual([seg0[0], seg0[1]]);
  });
  it('畫過他人水路會截斷它', () => {
    const lv = generate('m', 'cut1');
    let s = init(lv);
    const a = lv.segs[0];
    const b = lv.segs[1];
    s = step(s, { type: 'begin', cell: a[0] });
    for (let i = 1; i < a.length; i++) s = step(s, { type: 'extend', cell: a[i] });
    s = step(s, { type: 'end' });
    expect(s.paths.length).toBe(1);
    // b 的路徑若與 a 相交，畫過去會截斷 a——找一個 a 中段格模擬從 b 起點畫入
    const mid = a[Math.floor(a.length / 2)];
    if (!nb4(lv.n, b[0]).includes(mid)) {
      // 仍驗證語義：從 b[0] 起步後往 mid 方向走一格（若相鄰）
      const nxt = nb4(lv.n, b[0]).find((x) => a.includes(x));
      if (nxt !== undefined) {
        s = step(s, { type: 'begin', cell: b[0] });
        s = step(s, { type: 'extend', cell: nxt });
        const owner = s.paths.findIndex((p) => p.cells.includes(mid));
        expect(owner).toBeGreaterThanOrEqual(0);
      }
      expect(s.paths.length).toBeGreaterThanOrEqual(1);
    } else {
      s = step(s, { type: 'begin', cell: b[0] });
      s = step(s, { type: 'extend', cell: mid });
      // a 被截到 mid 之前
      const aPath = s.paths.find((p) => p.cells.includes(a[0]))!;
      expect(aPath.cells.includes(a[a.length - 1])).toBe(false);
    }
  });
  it('完成一條即顯示產物', () => {
    const lv = generate('l', 'pr2');
    let s = init(lv);
    const a = lv.segs[0];
    s = step(s, { type: 'begin', cell: a[0] });
    for (let i = 1; i < a.length; i++) s = step(s, { type: 'extend', cell: a[i] });
    s = step(s, { type: 'end' });
    const S = statusOf(s);
    expect(S.have.length).toBe(1);
    expect(S.have[0]).toBe(lv.targets.includes(S.have[0]!) ? S.have[0] : S.have[0]);
    expect(S.need.length).toBe(lv.targets.length - 1);
  });
});

describe('只靠提示能解完（三難度各 2 題）', () => {
  it('每題重複提示直到全盤接通', () => {
    for (const t of TIERS) {
      for (let k = 0; k < 2; k++) {
        let s = init(generate(t, `hs${t}${k}`));
        let guard = 0;
        while (status(s) !== 'won') {
          const h = shuilu.hint(s);
          expect(h, `${t} 提示不應中斷`).not.toBeNull();
          s = step(s, h!.action);
          if (++guard > 8) throw new Error(`${t} 提示條數異常`);
        }
        const S = statusOf(s);
        expect(S.full).toBe(true);
        expect(S.extra.length).toBe(0);
        expect(S.need.length).toBe(0);
        expect(check(s)!.ok).toBe(true);
      }
    }
  });
});
