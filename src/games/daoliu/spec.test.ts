// 五元導流：路徑構造可解、重現性、玩法規則（docs/08 §3）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString } from '../../core/rng';
import { CYCLE } from '../../core/elements';
import { daoliu } from './module';
import { adjacent, generate, type Tier } from './generator';
import { check, init, status, step } from './rules';

const N = process.env.FULL_BATCH === '1' ? 300 : 60;
const TIERS: Tier[] = ['l', 'm', 'h'];

describe('構造可解（批次驗證）', () => {
  for (const t of TIERS) {
    it(`${t} 難度 ${N} 陣：路徑合法、可沿循環走通`, () => {
      const seeds = Array.from({ length: N }, (_, i) => `d${t}${i}`);
      const rep = batchValidate(daoliu, t, seeds);
      expect(rep.failed, rep.failures.map((f) => f.reason).join(';')).toBe(0);
    });
  }
  it('規格：網格與符文數隨難度', () => {
    expect(generate('l', 'st1').n).toBe(5);
    expect(generate('m', 'st1').n).toBe(6);
    expect(generate('h', 'st1').n).toBe(7);
    for (const t of TIERS) expect(generate(t, 'st2').runes.length).toBe({ l: 2, m: 3, h: 4 }[t]);
  });
});

describe('重現性與迴歸', () => {
  it('同種子＝同陣', () => {
    for (const t of TIERS) {
      const a = generate(t, 'same4');
      const b = generate(t, 'same4');
      expect(a.grid).toEqual(b.grid);
      expect(a.sol).toEqual(b.sol);
      expect(a.runes).toEqual(b.runes);
    }
  });
  it('迴歸種子的陣指紋不變', () => {
    const reg = JSON.parse(
      readFileSync(fileURLToPath(new URL('./regression.json', import.meta.url)), 'utf8'),
    ) as Record<string, string>;
    for (const [key, want] of Object.entries(reg)) {
      const [t, seed] = key.split(':');
      const lv = generate(t as Tier, seed);
      const fp = hashString(JSON.stringify([lv.grid, lv.sol, lv.runes]));
      expect(fp, key).toBe(want);
    }
  });
});

describe('玩法規則', () => {
  it('合法移動：相鄰且為循環下一個元素', () => {
    const lv = generate('l', 'mv1');
    let s = init(lv);
    expect(s.path).toEqual([lv.start]);
    // 第一格必是 sol[1]（起點只有它能接）
    s = step(s, { type: 'move', cell: lv.sol[1] });
    expect(s.path).toEqual([lv.start, lv.sol[1]]);
  });
  it('不相鄰或循環不對會被拒絕並給提示', () => {
    const lv = generate('l', 'mv2');
    let s = init(lv);
    const far = 0; // 右上角，與左下起點不相鄰（n≥5）
    s = step(s, { type: 'move', cell: far });
    expect(s.note).toContain('相鄰');
    const c = check(s);
    expect(c).not.toBeNull();
    expect(c!.ok).toBe(false);
    // 錯誤訊息消化後 note 清空
    expect(s.note).toBeNull();
  });
  it('退回：點走過的格子截斷路徑', () => {
    const lv = generate('m', 'bk1');
    let s = init(lv);
    s = step(s, { type: 'move', cell: lv.sol[1] });
    s = step(s, { type: 'move', cell: lv.sol[2] });
    s = step(s, { type: 'move', cell: lv.sol[1] });
    expect(s.path).toEqual([lv.start, lv.sol[1]]);
  });
  it('起點是太陽、路徑依循環', () => {
    const lv = generate('h', 'cy1');
    expect(lv.grid[lv.start]).toBe('sun');
    lv.sol.forEach((c, k) => expect(lv.grid[c]).toBe(CYCLE[k % 5]));
    for (let k = 1; k < lv.sol.length; k++) expect(adjacent(lv.sol[k - 1], lv.sol[k], lv.n)).toBe(true);
  });
});

describe('只靠提示能解完（三難度各 2 陣）', () => {
  it('每陣重複提示直到能量流入陣心', () => {
    for (const t of TIERS) {
      for (let k = 0; k < 2; k++) {
        let s = init(generate(t, `hs${t}${k}`));
        let guard = 0;
        while (status(s) !== 'won') {
          const h = daoliu.hint(s);
          expect(h, `${t} 提示不應中斷`).not.toBeNull();
          s = step(s, h!.action);
          if (++guard > 40) throw new Error(`${t} 提示步數異常`);
        }
        expect(s.path).toEqual(s.level.sol);
        expect(check(s)!.ok).toBe(true);
      }
    }
  });
});
