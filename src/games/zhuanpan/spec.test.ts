// 五元轉盤：規則、求解器、生成器、批次 300 關與迴歸種子（docs/08）。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString } from '../../core/rng';
import { zhuanpan } from './module';
import { GOAL, affects, applyPressVector, init, step } from './rules';
import { solve } from './solver';
import { generate } from './generator';

const seedFor = (i: number) => (((i + 1) * 2654435761) >>> 0).toString(36);
const REGRESSION_SEEDS = Array.from({ length: 10 }, (_, i) => seedFor(i * 37 + 11));

describe('規則', () => {
  it('affects：角落只影響存在的鄰格', () => {
    expect(affects(3, 0)).toEqual([0, 3, 1]);
    expect(affects(3, 4)).toEqual([4, 1, 7, 3, 5]);
    expect(affects(3, 8)).toEqual([8, 5, 7]);
  });
  it('同格按 5 次回到原樣（模 5）', () => {
    const lv = generate('l', 'abc');
    let s = init(lv);
    const before = [...s.cur];
    for (let k = 0; k < 5; k++) s = step(s, { type: 'press', i: 4 });
    expect(s.cur).toEqual(before);
    expect(s.moves).toBe(5);
  });
  it('step 是純函式：不改動原 state', () => {
    const lv = generate('m', 'xyz');
    const s = init(lv);
    const snapshot = JSON.stringify(s);
    step(s, { type: 'press', i: 0 });
    expect(JSON.stringify(s)).toBe(snapshot);
  });
  it('復原與重來', () => {
    const lv = generate('l', 'p1');
    let s = init(lv);
    s = step(s, { type: 'press', i: 0 });
    s = step(s, { type: 'press', i: 1 });
    s = step(s, { type: 'undo' });
    expect(s.moves).toBe(1);
    s = step(s, { type: 'reset' });
    expect(s.cur).toEqual(lv.start);
    expect(s.moves).toBe(0);
    expect(s.hist).toEqual([]);
  });
  it('applyPressVector 與逐次按等價', () => {
    const lv = generate('h', 'vec');
    const x = solve(lv.n, lv.start)!;
    const viaVector = applyPressVector(lv.n, lv.start, x);
    let s = init(lv);
    for (let i = 0; i < x.length; i++) for (let q = 0; q < x[i]; q++) s = step(s, { type: 'press', i });
    expect(s.cur).toEqual(viaVector);
    expect(s.cur.every((v) => v === GOAL)).toBe(true);
  });
});

describe('求解器', () => {
  it('求解向量能解到全森林', () => {
    for (const [tier, seed] of [
      ['l', 'slv1'],
      ['m', 'slv2'],
      ['h', 'slv3'],
    ] as const) {
      const lv = generate(tier, seed);
      const x = solve(lv.n, lv.start);
      expect(x, `${tier} 應可解`).not.toBeNull();
      expect(applyPressVector(lv.n, lv.start, x!).every((v) => v === GOAL)).toBe(true);
    }
  });
});

describe('生成器', () => {
  it('同難度＋同種子＝同一關（可重現）', () => {
    for (const tier of ['l', 'm', 'h'] as const) {
      expect(generate(tier, 'repro')).toEqual(generate(tier, 'repro'));
    }
  });
  it('不同種子（取樣）產生不同盤面', () => {
    const a = generate('h', 'aaa');
    const b = generate('h', 'bbb');
    expect(a.start).not.toEqual(b.start);
  });
});

describe('提示：只靠提示能解完（各難度）', () => {
  it('從開局一路按提示到過關', () => {
    for (const tier of ['l', 'm', 'h'] as const) {
      const lv = generate(tier, 'hint-run');
      const bound = solve(lv.n, lv.start)!.reduce((x, y) => x + y, 0);
      let s = init(lv);
      let steps = 0;
      while (zhuanpan.status(s) === 'playing') {
        const h = zhuanpan.hint(s);
        expect(h, `${tier} 提示不應中斷`).not.toBeNull();
        s = step(s, h!.action);
        steps++;
        if (steps > bound + 2) throw new Error(`${tier} 提示步數超過上限`);
      }
      expect(steps).toBeLessThanOrEqual(bound);
    }
  });
});

describe('批次生成驗證（每難度 300 關，0 失敗；SA §10）', () => {
  it('l/m/h 全數通過且生成 < 200ms/關', () => {
    for (const tier of ['l', 'm', 'h'] as const) {
      const rep = batchValidate(zhuanpan, tier, Array.from({ length: 300 }, (_, i) => seedFor(i + 1)));
      expect(rep.failed, JSON.stringify(rep.failures)).toBe(0);
      expect(rep.dupSeeds).toBe(0);
      expect(rep.msPerLevel).toBeLessThan(200);
    }
  });
  it('不重複率 > 80%', () => {
    for (const tier of ['l', 'm', 'h'] as const) {
      const starts = new Set(
        Array.from({ length: 300 }, (_, i) => hashString(generate(tier, seedFor(i + 301)).start.join(','))),
      );
      expect(starts.size / 300).toBeGreaterThan(0.8);
    }
  });
});

describe('迴歸測試種子（docs/08 §5）', () => {
  const regPath = fileURLToPath(new URL('./regression.json', import.meta.url));
  type RegTable = Record<string, string>;
  let want: RegTable = {};
  const have = existsSync(regPath);
  if (have) want = JSON.parse(readFileSync(regPath, 'utf8')) as RegTable;
  const got: RegTable = {};
  for (const tier of ['l', 'm', 'h'] as const) {
    for (const seed of REGRESSION_SEEDS) {
      const lv = generate(tier, seed);
      got[`${tier}-${seed}`] = hashString(JSON.stringify({ n: lv.n, start: lv.start }));
    }
  }
  it(have ? '固定種子的盤面雜湊不變' : '首次建立迴歸基準檔', () => {
    if (!have) {
      writeFileSync(regPath, `${JSON.stringify(got, null, 2)}\n`);
      return;
    }
    for (const [k, v] of Object.entries(got)) {
      expect(want[k], `種子 ${k} 的盤面改變了——若屬刻意改動請遞增 GENERATOR_VERSION 並重建 regression.json`).toBe(v);
    }
  });
});
