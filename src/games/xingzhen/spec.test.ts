// 五元星陣：唯一解、重現性、玩法規則（docs/08 §3；推理類須唯一解）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString } from '../../core/rng';
import { xingzhen } from './module';
import { countSolutions, generate, rel, type Tier } from './generator';
import { check, init, status, step } from './rules';

const N = process.env.FULL_BATCH === '1' ? 300 : 60;
const TIERS: Tier[] = ['l', 'm', 'h'];

describe('唯一解（批次驗證）', () => {
  for (const t of TIERS) {
    it(`${t} 難度 ${N} 陣：窮舉解數恰為 1`, () => {
      const seeds = Array.from({ length: N }, (_, i) => `x${t}${i}`);
      const rep = batchValidate(xingzhen, t, seeds);
      expect(rep.failed, rep.failures.map((f) => f.reason).join(';')).toBe(0);
    });
  }
  it('節點數與結構隨難度遞增', () => {
    expect(generate('l', 'st1').n).toBe(5);
    expect(generate('m', 'st1').n).toBe(6);
    expect(generate('h', 'st1').n).toBe(7);
    for (const t of TIERS) {
      const lv = generate(t, 'st2');
      expect(lv.edges.length).toBe(lv.n * 2);
      expect(lv.locked.some(Boolean)).toBe(true);
      expect(lv.tray.length + lv.locked.filter(Boolean).length).toBe(lv.n);
    }
  });
});

describe('重現性與迴歸', () => {
  it('同種子＝同陣（解、記號、托盤）', () => {
    for (const t of TIERS) {
      const a = generate(t, 'same2');
      const b = generate(t, 'same2');
      expect(a.sol).toEqual(b.sol);
      expect(a.labels).toEqual(b.labels);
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
      const fp = hashString(JSON.stringify([lv.sol, lv.labels, lv.locked, lv.tray]));
      expect(fp, key).toBe(want);
    }
  });
});

describe('玩法規則', () => {
  it('rel：相鄰＝生、相同＝same、其他＝衝', () => {
    expect(rel('sun', 'sea')).toBe('gen');
    expect(rel('sea', 'sun')).toBe('gen');
    expect(rel('sun', 'rain')).toBe('clash');
    expect(rel('sun', 'sun')).toBe('same');
  });
  it('放置：選托盤→放節點；再點節點可取回', () => {
    let s = init(generate('l', 'pl1'));
    const trayIdx = s.tray.findIndex((x) => x !== null);
    s = step(s, { type: 'select', tray: trayIdx });
    const node = s.nodes.findIndex((v, i) => !s.level.locked[i] && !v);
    s = step(s, { type: 'place', node });
    expect(s.nodes[node]).not.toBeNull();
    s = step(s, { type: 'place', node });
    expect(s.nodes[node]).toBeNull();
    expect(s.tray.some((x) => x !== null)).toBe(true);
  });
  it('固定節點不可覆寫', () => {
    const s = init(generate('l', 'lk1'));
    const lockIdx = s.level.locked.findIndex(Boolean);
    const s2 = step(s, { type: 'place', node: lockIdx });
    expect(s2).toBe(s);
  });
  it('清空重排回到初始（保留固定）', () => {
    let s = init(generate('m', 'cl1'));
    const free = s.nodes.findIndex((v, i) => !s.level.locked[i] && !v);
    s = step(s, { type: 'select', tray: 0 });
    s = step(s, { type: 'place', node: free });
    s = step(s, { type: 'clear' });
    expect(s.nodes.filter((v, i) => !s.level.locked[i] && v).length).toBe(0);
  });
});

describe('只靠提示能解完（三難度各 3 陣）', () => {
  it('每陣重複提示直到全部記號成立', () => {
    for (const t of TIERS) {
      for (let k = 0; k < 3; k++) {
        let s = init(generate(t, `hs${t}${k}`));
        let guard = 0;
        while (status(s) !== 'won') {
          const h = xingzhen.hint(s);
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
  it('countSolutions 與 limit 截止', () => {
    const lv = generate('l', 'cs1');
    // 把所有記號刪掉＋只留一個固定點 → 解數 > 1（limit=2 提早回 2）
    const labels = lv.labels.map(() => null);
    expect(countSolutions(lv.edges, labels, lv.locked, lv.sol, 2)).toBe(2);
  });
});
