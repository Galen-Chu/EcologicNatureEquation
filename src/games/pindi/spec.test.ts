// 五元拼地：構造、重現性、星等門檻與提示可玩滿（docs/08 §3）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString, makeRng, seedToNum } from '../../core/rng';
import { pindi } from './module';
import { botPlay, generate, scoreOf, type Tier } from './generator';
import { check, init, over, stars, status, step } from './rules';

const N = process.env.FULL_BATCH === '1' ? 300 : 60;
const TIERS: Tier[] = ['l', 'm', 'h'];

describe('構造（批次驗證）', () => {
  for (const t of TIERS) {
    it(`${t} 難度 ${N} 張地圖：結構完整、電腦分數可算`, () => {
      const seeds = Array.from({ length: N }, (_, i) => `pd${t}${i}`);
      const rep = batchValidate(pindi, t, seeds);
      expect(rep.failed, rep.failures.map((f) => f.reason).join(';')).toBe(0);
    }, 600_000);
  }
});

describe('星等門檻有意義（原型驗證方式）', () => {
  it('隨機放置通常追不上電腦（≥ 8/10 張地圖隨機 ≤ 電腦）', () => {
    let behind = 0;
    for (let k = 0; k < 10; k++) {
      const lv = generate('m', `rnd${k}`);
      const par = botPlay(lv);
      const R = makeRng(seedToNum(`rnd${k}`));
      const g = [...lv.g];
      for (const off of lv.offers) {
        const empties = g.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
        g[R.pick(empties)] = R.pick(off);
      }
      if (scoreOf(lv, g).total <= par) behind++;
    }
    expect(behind).toBeGreaterThanOrEqual(8);
  });
});

describe('重現性與迴歸', () => {
  it('同種子＝同地圖', () => {
    for (const t of TIERS) {
      const a = generate(t, 'same9');
      const b = generate(t, 'same9');
      expect(a.g).toEqual(b.g);
      expect(a.offers).toEqual(b.offers);
      expect(a.orders).toEqual(b.orders);
    }
  });
  it('迴歸種子的地圖指紋不變', () => {
    const reg = JSON.parse(
      readFileSync(fileURLToPath(new URL('./regression.json', import.meta.url)), 'utf8'),
    ) as Record<string, string>;
    for (const [key, want] of Object.entries(reg)) {
      const [t, seed] = key.split(':');
      const lv = generate(t as Tier, seed);
      const fp = hashString(JSON.stringify([lv.g, lv.offers, lv.orders]));
      expect(fp, key).toBe(want);
    }
  });
});

describe('玩法規則', () => {
  it('放置推進回合、復原還原狀態', () => {
    let s = init(generate('l', 'pl3'));
    const empty = s.g.findIndex((v) => !v);
    const g0 = [...s.g];
    s = step(s, { type: 'place', i: empty });
    expect(s.turn).toBe(1);
    expect(s.g[empty]).not.toBeNull();
    s = step(s, { type: 'undo' });
    expect(s.g).toEqual(g0);
    expect(s.turn).toBe(0);
  });
  it('提示給出可放的位置；照提示玩完至少 2 星', () => {
    for (const t of TIERS) {
      let s = init(generate(t, `hs${t}0`));
      let guard = 0;
      while (!over(s)) {
        const h = pindi.hint(s);
        expect(h, `${t} 提示不應中斷`).not.toBeNull();
        s = step(s, h!.action);
        expect(s.hl).toBeGreaterThanOrEqual(0);
        s = step(s, { type: 'place', i: s.hl! });
        if (++guard > 40) throw new Error(`${t} 回合數異常`);
      }
      expect(status(s)).toBe('won');
      expect(check(s)!.ok).toBe(true);
      expect(stars(s)).toBeGreaterThanOrEqual(2);
    }
  });
});
