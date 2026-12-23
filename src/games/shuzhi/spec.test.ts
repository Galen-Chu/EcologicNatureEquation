// 五元數織：生成可解（純邏輯）、提示解完、批次與迴歸種子。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { hashString } from '../../core/rng';
import { batchValidate } from '../../core/game';
import { shuzhi, init, status, step } from './module';
import { generate, verify } from './generator';
import './module';

const seedFor = (i: number) => (((i + 1) * 2654435761) >>> 0).toString(36);

describe('生成與可解性', () => {
  it('同種子同謎面；贈送格數合理', () => {
    const a = generate('l', 'rep');
    const b = generate('l', 'rep');
    expect(a.sol).toEqual(b.sol);
    expect(a.giv.size).toBeLessThanOrEqual(a.n * 2);
  });
  it('verify：從贈送格純邏輯解到全確定（唯一解）', () => {
    for (const tier of ['l', 'm', 'h'] as const) {
      const v = verify(generate(tier, `slv-${tier}`));
      expect(v.ok, `${tier}: ${v.reason}`).toBe(true);
    }
  });
});

describe('提示：只靠提示能解完（各難度）', () => {
  for (const tier of ['l', 'm', 'h'] as const) {
    it(`${tier}：提示逐步填到完成`, { timeout: 120_000 }, () => {
      let s = init(generate(tier, `hint-${tier}`));
      let steps = 0;
      while (status(s) === 'playing' && steps < 220) {
        const h = shuzhi.hint(s);
        if (!h || h.action.type !== 'reveal' || h.action.i < 0) break;
        s = step(s, h.action);
        steps++;
      }
      expect(status(s), tier).toBe('won');
    });
  }
});

describe('批次驗證（每難度 300 幅）', () => {
  for (const tier of ['l', 'm'] as const) {
    it(`${tier}：300 幅 0 失敗`, { timeout: 300_000 }, () => {
      const rep = batchValidate(shuzhi, tier, Array.from({ length: 300 }, (_, i) => seedFor(i + 1)));
      expect(rep.failed, JSON.stringify(rep.failures)).toBe(0);
    });
  }
  for (let part = 0; part < 10; part++) {
    it(`h：30 幅 ×10（第 ${part + 1} 段）`, { timeout: 300_000 }, () => {
      const rep = batchValidate(shuzhi, 'h', Array.from({ length: 30 }, (_, i) => seedFor(part * 30 + i + 1)));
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
    for (let i = 0; i < 10; i++) {
      const seed = seedFor(i * 51 + 19);
      const lv = generate(tier, seed);
      got[`${tier}-${seed}`] = hashString(JSON.stringify({ s: lv.sol, g: [...lv.giv.entries()], n: lv.name }));
    }
  }
  it(have ? '固定種子的謎面雜湊不變' : '首次建立迴歸基準檔', { timeout: 120_000 }, () => {
    if (!have) {
      writeFileSync(regPath, `${JSON.stringify(got, null, 2)}\n`);
      return;
    }
    for (const [k, v] of Object.entries(got)) {
      expect(want[k], `種子 ${k} 改變了——若屬刻意改動請遞增 GENERATOR_VERSION 並重建 regression.json`).toBe(v);
    }
  });
});
