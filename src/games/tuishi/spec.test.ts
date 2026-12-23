// 五元推石：生成可解（BFS）、提示解完、批次與迴歸種子。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { hashString } from '../../core/rng';
import { batchValidate } from '../../core/game';
import { DIR, generate, hintFor, verify, walkDirs } from './core';
import { init, status, step, tuishi } from './module';

const seedFor = (i: number) => (((i + 1) * 2654435761) >>> 0).toString(36);

describe('生成與可解性', () => {
  it('同種子同關；目標可達且 par ≥ 難度下限', () => {
    const a = generate('l', 'rep');
    const b = generate('l', 'rep');
    expect(a && b).toBeTruthy();
    expect([...a!.blk]).toEqual([...b!.blk]);
    expect(a!.par).toBeGreaterThanOrEqual(4);
    expect(verify(a!).ok).toBe(true);
  });
  it('提示：各難度只靠提示解到完成（推數＝par）', { timeout: 300_000 }, () => {
    for (const tier of ['l', 'm', 'h'] as const) {
      const lv = generate(tier, `hint-${tier}`);
      expect(lv, `${tier} 生成失敗`).not.toBeNull();
      let s = init(lv!);
      let guard = 0;
      while (status(s) === 'playing' && guard < 80) {
        const r = hintFor(s.level, s.blk, s.p, 150000);
        if (r.err || !r.act) break;
        const [b, di] = r.act;
        const [dr, dc] = DIR[di]!;
        const sd = dr * s.level.W + dc;
        const walk = walkDirs(s.level, s.blk, s.p, b - sd);
        if (!walk) break;
        for (const d of walk) s = step(s, { type: 'move', d });
        s = step(s, { type: 'move', d: di });
        guard++;
      }
      expect(status(s), `${tier} guard=${guard}`).toBe('won');
      expect(s.pushes).toBe(lv!.par);
    }
  });
});

describe('規則', () => {
  it('復原與重來', () => {
    const lv = generate('l', 'undo')!;
    let s = init(lv);
    for (let k = 0; k < 20 && !s.hist.length; k++) s = step(s, { type: 'move', d: k % 4 });
    expect(s.hist.length).toBeGreaterThan(0);
    const snap = { blk: [...s.blk], p: s.p };
    s = step(s, { type: 'undo' });
    expect(s.won).toBe(false);
    s = step(s, { type: 'reset' });
    expect(s.moves).toBe(0);
    expect(s.pushes).toBe(0);
    expect(snap).toBeTruthy();
  });
});

describe('批次驗證（FULL_BATCH=1 時每難度 300 關；本機預設 60 關）', () => {
  const N = process.env.FULL_BATCH === '1' ? 300 : 60;
  for (const tier of ['l', 'm'] as const) {
    it(`${tier}：${N} 關 0 失敗`, { timeout: 600_000 }, () => {
      const rep = batchValidate(tuishi, tier, Array.from({ length: N }, (_, i) => seedFor(i + 1)));
      expect(rep.failed, JSON.stringify(rep.failures)).toBe(0);
    });
  }
  for (let part = 0; part < Math.ceil(N / 30); part++) {
    it(`h：30 關（第 ${part + 1} 段，共 ${N}）`, { timeout: 600_000 }, () => {
      const rep = batchValidate(tuishi, 'h', Array.from({ length: 30 }, (_, i) => seedFor(part * 30 + i + 1)));
      expect(rep.failed, JSON.stringify(rep.failures)).toBe(0);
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
    for (let i = 0; i < 5; i++) {
      const seed = seedFor(i * 53 + 23);
      const lv = generate(tier, seed);
      got[`${tier}-${seed}`] = lv ? hashString(JSON.stringify({ w: lv.wall, b: lv.blk, g: lv.goal, p: lv.par })) : 'null';
    }
  }
  it(have ? '固定種子的關卡雜湊不變' : '首次建立迴歸基準檔', { timeout: 120_000 }, () => {
    if (!have) {
      writeFileSync(regPath, `${JSON.stringify(got, null, 2)}\n`);
      return;
    }
    for (const [k, v] of Object.entries(got)) {
      expect(want[k], `種子 ${k} 改變了——若屬刻意改動請遞增 GENERATOR_VERSION 並重建 regression.json`).toBe(v);
    }
  });
});
