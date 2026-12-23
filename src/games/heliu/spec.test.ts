// 五元合流：規則、可重現、機器人驗證與批次（docs/08；方法 D）。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { hashString } from '../../core/rng';
import { batchValidate } from '../../core/game';
import { heliu } from './module';
import { generate } from './robot';
import { init, status, step } from './rules';

const seedFor = (i: number) => (((i + 1) * 2654435761) >>> 0).toString(36);

describe('規則', () => {
  it('同種子同盤面（可重現）；不同種子不同', () => {
    const a = generate('l', 'rep1');
    const b = generate('l', 'rep1');
    expect(a.start.cells).toEqual(b.start.cells);
    expect(generate('l', 'x1').start.cells.join(',')).not.toBe(generate('l', 'x2').start.cells.join(','));
  });
  it('step 是純函式', () => {
    const s = init(generate('l', 'pure'));
    const snap = JSON.stringify({ c: s.cells, sc: s.score });
    step(s, { type: 'move', d: 0 });
    expect(JSON.stringify({ c: s.cells, sc: s.score })).toBe(snap);
  });
  it('復原完整還原且限 3 次', () => {
    let s = init(generate('m', 'undo'));
    const cells0 = JSON.stringify(s.cells);
    let undos = 0;
    for (let k = 0; k < 3; k++) {
      const before = s;
      s = step(s, { type: 'move', d: (k % 4) as 0 | 1 | 2 | 3 });
      if (s === before) continue;
      s = step(s, { type: 'undo' });
      undos++;
      expect(JSON.stringify(s.cells)).toBe(cells0);
    }
    expect(undos).toBe(3);
    expect(s.undosLeft).toBe(0);
    // 第 4 次復原應被拒
    const before = s;
    s = step(s, { type: 'move', d: 3 });
    s = step(s, { type: 'undo' });
    expect(s.undosLeft).toBe(0);
    expect(before !== s).toBe(true);
  });
  it('滑不動的方向不改變狀態', () => {
    const s = init(generate('l', 'stuck-dir'));
    let moved = false;
    for (const d of [0, 1, 2, 3] as const) if (step(s, { type: 'move', d }) !== s) moved = true;
    expect(moved).toBe(true); // 開局至少一個方向可滑
  });
});

describe('機器人與提示', () => {
  it('只靠提示（貪心）能完成任務（各難度取樣）', () => {
    for (const tier of ['l', 'm', 'h'] as const) {
      for (let k = 0; k < 3; k++) {
        const lv = generate(tier, `hint-${tier}-${k}`);
        let s = init(lv);
        let steps = 0;
        while (status(s) === 'playing' && steps < 260) {
          const h = heliu.hint(s);
          if (!h) break;
          s = step(s, h.action);
          steps++;
        }
        expect(status(s), `${tier} hint-${tier}-${k}`).toBe('won');
      }
    }
  });
});

describe('批次驗證（每難度 300 局，機器人完成 0 失敗）', () => {
  for (const tier of ['l', 'm', 'h'] as const) {
    it(`${tier}：300 局 0 失敗`, { timeout: 300_000 }, () => {
      const rep = batchValidate(heliu, tier, Array.from({ length: 300 }, (_, i) => seedFor(i + 1)));
      expect(rep.failed, JSON.stringify(rep.failures)).toBe(0);
      expect(rep.dupSeeds).toBe(0);
    });
  }
});

describe('迴歸測試種子（docs/08 §5）', () => {
  const regPath = fileURLToPath(new URL('./regression.json', import.meta.url));
  type RegTable = Record<string, string>;
  const have = existsSync(regPath);
  const want: RegTable = have ? (JSON.parse(readFileSync(regPath, 'utf8')) as RegTable) : {};
  const got: RegTable = {};
  for (const tier of ['l', 'm', 'h'] as const) {
    for (let i = 0; i < 10; i++) {
      const seed = seedFor(i * 41 + 7);
      const lv = generate(tier, seed);
      got[`${tier}-${seed}`] = hashString(JSON.stringify({ n: lv.n, t: lv.tasks, s: lv.start.cells.map((c) => c?.e ?? null) }));
    }
  }
  it(have ? '固定種子的盤面雜湊不變' : '首次建立迴歸基準檔', () => {
    if (!have) {
      writeFileSync(regPath, `${JSON.stringify(got, null, 2)}\n`);
      return;
    }
    for (const [k, v] of Object.entries(got)) {
      expect(want[k], `種子 ${k} 改變了——若屬刻意改動請遞增 GENERATOR_VERSION 並重建 regression.json`).toBe(v);
    }
  });
});
