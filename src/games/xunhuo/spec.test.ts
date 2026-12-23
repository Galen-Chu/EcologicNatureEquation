// 五元尋火：求解器正確性、生成可解、批次 300 關與迴歸種子。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { hashString } from '../../core/rng';
import { batchValidate } from '../../core/game';
import { xunhuo } from './module';
import { generate } from './generator';
import { init, status, step } from './rules';
import { deduce, runSolver } from './solver';

const seedFor = (i: number) => (((i + 1) * 2654435761) >>> 0).toString(36);

describe('生成與求解', () => {
  it('同種子同盤面；開局線索數合理', () => {
    const a = generate('l', 'rep');
    const b = generate('l', 'rep');
    expect(a.fire).toEqual(b.fire);
    expect(a.giv).toEqual(b.giv);
    expect(a.giv.length).toBeGreaterThan(0);
    expect(a.giv.length).toBeLessThan(a.n * a.n / 2);
  });
  it('求解器結論全部與答案一致（推理不偷看）', () => {
    for (const tier of ['l', 'm', 'h'] as const) {
      for (let k = 0; k < 3; k++) {
        const B = generate(tier, `slv-${tier}-${k}`);
        const st = Array<number>(B.n * B.n).fill(0);
        for (const g of B.giv) st[g] = 1;
        while (true) {
          const before = st.join('');
          const st2 = [...st];
          const d = deduce(B, st2);
          if (!d) break;
          if (d.fire) expect(B.fire[d.cell], `${tier} 誤推火種`).toBe(true);
          else expect(B.fire[d.cell], `${tier} 誤推安全`).toBe(false);
          st[d.cell] = d.fire ? 2 : 1;
          if (st.join('') === before) break;
        }
        runSolver(B, st);
        expect(st.every((v, i) => B.fire[i] || v === 1), `${tier} 應推理到底`).toBe(true);
      }
    }
  });
});

describe('提示：只靠提示能解完（各難度）', () => {
  it('提示逐步走到底，失誤 0', () => {
    for (const tier of ['l', 'm', 'h'] as const) {
      let s = init(generate(tier, `hint-${tier}`));
      let steps = 0;
      while (status(s) === 'playing' && steps < 400) {
        const h = xunhuo.hint(s);
        if (!h) break;
        s = step(s, h.action);
        steps++;
      }
      expect(status(s), tier).toBe('won');
      expect(s.miss).toBe(0);
    }
  });
});

describe('批次驗證（每難度 300 關，純邏輯可解 0 失敗）', () => {
  for (const tier of ['l', 'm', 'h'] as const) {
    it(`${tier}：300 關 0 失敗`, { timeout: 120_000 }, () => {
      const rep = batchValidate(xunhuo, tier, Array.from({ length: 300 }, (_, i) => seedFor(i + 1)));
      expect(rep.failed, JSON.stringify(rep.failures)).toBe(0);
      expect(rep.dupSeeds).toBe(0);
      expect(rep.msPerLevel).toBeLessThan(200);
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
      const seed = seedFor(i * 43 + 13);
      const lv = generate(tier, seed);
      got[`${tier}-${seed}`] = hashString(JSON.stringify({ f: lv.fire, e: lv.el, g: lv.giv }));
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
