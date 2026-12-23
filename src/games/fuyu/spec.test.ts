// 五元復育：14 關學習路線＋隨機中高階的生成驗證、提示解完與迴歸種子。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { hashString } from '../../core/rng';
import { batchValidate } from '../../core/game';
import { fuyu, init, status, step } from './module';
import { generate, generatePath, verify } from './generator';
import { simulate } from './sim';
import { PATH } from './levels';

const seedFor = (i: number) => (((i + 1) * 2654435761) >>> 0).toString(36);

describe('學習路線 14 關', () => {
  it('每關都生成得出來且內建解法過關', { timeout: 120_000 }, () => {
    PATH.forEach((L, k) => {
      const lv = generatePath(L.seed, L.spec, k);
      expect(verify(lv).ok, `第 ${k + 1} 關「${L.name}」內建解法未過`).toBe(true);
    });
  });
  it('同種子同盤面', () => {
    const a = generatePath(PATH[0].seed, PATH[0].spec);
    const b = generatePath(PATH[0].seed, PATH[0].spec);
    expect(a.ter).toEqual(b.ter);
    expect(a.tgt).toEqual(b.tgt);
  });
});

describe('模擬規則', () => {
  it('太陽照亮整行整列直到岩石', () => {
    const n = 5;
    const ter = Array<number>(25).fill(0);
    ter[10] = 2; // (2,0) 岩石：擋住向下的光
    const S = simulate(n, ter, new Map([[0, 'sun']]));
    expect(S.lit[0]).toBe(true);
    expect(S.lit[5]).toBe(true); // (1,0) 岩石前
    expect(S.lit[10]).toBe(false); // 岩石本身不照
    expect(S.lit[15]).toBe(false); // 岩石後方
    expect(S.lit[20]).toBe(false);
    expect(S.lit[4]).toBe(true); // 向右整列不受影響
  });
  it('光＋水→森林；只有光→沙漠；只有水→泥土', () => {
    const n = 3;
    const ter = Array<number>(9).fill(0);
    const S = simulate(n, ter, new Map([[0, 'sun'], [8, 'rain']]));
    // 太陽(0,0)照第0行第0列；雨(2,2)濕潤十字（8,5,7）
    expect(S.fin[0]).toBeNull(); // 放工具的格不變化（原型行為）
    expect(S.fin[2]).toBe('desert'); // (0,2) 有光無水
    expect(S.fin[5]).toBe('mud'); // (1,2) 無光有水
    expect(S.fin[7]).toBe('mud'); // (2,1) 無光有水
    expect(S.fin[1]).toBe('desert'); // (0,1) 有光無水
  });
});

describe('提示：只靠提示能解完', () => {
  it('學習路線全 14 關：逐步提示到內建解法再開始循環', { timeout: 240_000 }, () => {
    PATH.forEach((L, k) => {
      const lv = generatePath(L.seed, L.spec, k);
      let s = init(lv);
      let hintSteps = 0;
      while (status(s) !== 'won') {
        const h = fuyu.hint(s);
        if (!h) break;
        if (h.action.type === 'run') {
          s = step(s, h.action);
        } else {
          s = step(s, h.action);
          hintSteps++;
        }
        if (hintSteps > 40) throw new Error(`第 ${k + 1} 關提示步數異常`);
      }
      expect(status(s), `第 ${k + 1} 關`).toBe('won');
      expect(s.tries).toBe(1); // 一路照提示＝一次成功
    });
  });
  it('隨機中高階（取樣）：提示解完', { timeout: 120_000 }, () => {
    for (const tier of ['m', 'h'] as const) {
      for (let k = 0; k < 3; k++) {
        const lv = generate(tier, `hint-${tier}-${k}`);
        let s = init(lv);
        let steps = 0;
        while (status(s) !== 'won' && steps < 40) {
          const h = fuyu.hint(s);
          if (!h) break;
          s = step(s, h.action);
          steps++;
        }
        expect(status(s), `${tier}-${k}`).toBe('won');
      }
    }
  });
});

describe('批次驗證（隨機每難度 300 盤，內建解法 0 失敗）', () => {
  for (const tier of ['l', 'm'] as const) {
    it(`${tier}：300 盤 0 失敗`, { timeout: 300_000 }, () => {
      const rep = batchValidate(fuyu, tier, Array.from({ length: 300 }, (_, i) => seedFor(i + 1)));
      expect(rep.failed, JSON.stringify(rep.failures)).toBe(0);
      expect(rep.dupSeeds).toBe(0);
    });
  }
  // 高階生成較慢，拆小段避免長時間同步運算餓死 Vitest worker 的 RPC（總數仍 300）
  for (let part = 0; part < 15; part++) {
    it(`h：20 盤 ×15（第 ${part + 1} 段）`, { timeout: 300_000 }, () => {
      const rep = batchValidate(fuyu, 'h', Array.from({ length: 20 }, (_, i) => seedFor(part * 20 + i + 1)));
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
      const seed = seedFor(i * 47 + 17);
      const lv = generate(tier, seed);
      got[`${tier}-${seed}`] = hashString(JSON.stringify({ t: lv.ter, g: lv.tgt }));
    }
  }
  for (let k = 0; k < 14; k++) {
    const L = PATH[k];
    const lv = generatePath(L.seed, L.spec, k);
    got[`p${k}`] = hashString(JSON.stringify({ t: lv.ter, g: lv.tgt }));
  }
  it(have ? '固定種子的盤面雜湊不變' : '首次建立迴歸基準檔', { timeout: 120_000 }, () => {
    if (!have) {
      writeFileSync(regPath, `${JSON.stringify(got, null, 2)}\n`);
      return;
    }
    for (const [k, v] of Object.entries(got)) {
      expect(want[k], `種子 ${k} 改變了——若屬刻意改動請遞增 GENERATOR_VERSION 並重建 regression.json`).toBe(v);
    }
  });
});
