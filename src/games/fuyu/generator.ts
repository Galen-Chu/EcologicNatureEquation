// 五元復育——生成器（自原型移植）：隨機地形→放工具→大地放最能修正問題處→模擬→
// 排除失敗→必要性檢查→從長出的森林挑目標（優先折光與擴散格）。
import { deriveNum, makeRng, seedToNum } from '../../core/rng';
import type { VerifyResult } from '../../core/game';
import { BARE, ICEA, ICEB, NEST, ROCK, SEA, WOOD } from './terrain';
import type { FuyuSpec } from './levels';
import { randomSpec } from './levels';
import { judge, nestMatters, simulate } from './sim';
import type { Place } from './sim';

export const GENERATOR_VERSION = 1;

export interface FuyuLevel {
  n: number;
  ter: number[];
  tgt: number[];
  /** 生成時找到的一組解（提示用） */
  sol: Place;
  inv: Record<string, number>;
  seed: string;
}

function generateFromSpec(spec: FuyuSpec, seed: string): FuyuLevel | null {
  const R = makeRng(seedToNum(seed));
  const n = spec.n;
  const N2 = n * n;
  for (let tries = 0; tries < 40000; tries++) {
    const ter = Array<number>(N2).fill(BARE);
    if (spec.sea) {
      const side = R.int(0, 3);
      const edge: number[] = [];
      for (let k = 0; k < n; k++)
        edge.push(side === 0 ? k : side === 1 ? (n - 1) * n + k : side === 2 ? k * n : k * n + n - 1);
      const s0 = R.int(0, n - spec.sea);
      for (let k = 0; k < spec.sea; k++) ter[edge[s0 + k]] = SEA;
    }
    const free = R.shuf([...Array(N2).keys()].filter((i) => !ter[i]));
    const put = (k: number, t: number | (() => number)) => {
      for (; k > 0; k--) ter[free.pop()!] = typeof t === 'function' ? t() : t;
    };
    put(R.int(spec.rock[0], spec.rock[1]), ROCK);
    put(spec.ice ?? 0, () => (R.f() < 0.5 ? ICEA : ICEB));
    put(spec.wood ?? 0, WOOD);
    put(spec.nest ?? 0, NEST);
    const bare = free.filter((i) => ter[i] === BARE);
    const place: Place = new Map();
    for (const t of ['sun', 'rain', 'sea'] as const) {
      const r = spec.tools[t];
      if (!r) continue;
      for (let k = R.int(r[0], r[1]); k > 0; k--) place.set(bare.pop()!, t);
    }
    if (spec.tools.earth) {
      const bad = (s: ReturnType<typeof simulate>) => s.desert + s.fire + s.scared;
      for (let k = R.int(spec.tools.earth[0], spec.tools.earth[1]); k > 0; k--) {
        const S0 = simulate(n, ter, place);
        let bestI = -1;
        let bestV = bad(S0);
        if (!bestV) break;
        for (const i of R.shuf(bare.filter((i) => S0.lit[i] && !place.has(i)))) {
          place.set(i, 'earth');
          const v = bad(simulate(n, ter, place));
          place.delete(i);
          if (v < bestV) {
            bestV = v;
            bestI = i;
          }
        }
        if (bestI < 0) break;
        place.set(bestI, 'earth');
        bare.splice(bare.indexOf(bestI), 1);
      }
    }
    const S = simulate(n, ter, place);
    if (S.desert || S.fire || S.scared) continue;
    const need = spec.need ?? [];
    if (need.includes('ice') && !S.viaIce.some((v, i) => v && S.fin[i] === 'forest')) continue;
    if (need.includes('wood') && !S.litWood) continue;
    if (need.includes('nest') && !nestMatters(n, ter, place)) continue;
    const spreadSet = new Set(S.waves.flat());
    const iceSet = new Set(S.viaIce.map((v, i) => (v && S.fin[i] === 'forest' ? i : -1)).filter((i) => i >= 0));
    const forests = S.fin.map((v, i) => (v === 'forest' ? i : -1)).filter((i) => i >= 0);
    if (forests.length < spec.tgt + 1) continue;
    if (spec.spread && !spreadSet.size) continue;
    const order = [
      ...R.shuf([...iceSet]),
      ...R.shuf([...spreadSet].filter((i) => !iceSet.has(i))),
      ...R.shuf(forests.filter((i) => !iceSet.has(i) && !spreadSet.has(i))),
    ];
    const tgt = order.slice(0, spec.tgt);
    const G = { n, ter, tgt };
    if (judge(G, new Map()).ok) continue; // 空盤不可已過關（interesting 檢查）
    if (need.includes('earth') || need.includes('sea')) {
      let ok = true;
      for (const [i, t] of place)
        if ((t === 'earth' && need.includes('earth')) || (t === 'sea' && need.includes('sea'))) {
          const p2 = new Map(place);
          p2.delete(i);
          if (judge(G, p2).ok) {
            ok = false;
            break;
          }
        }
      if (!ok) continue;
    }
    const inv: Record<string, number> = {};
    for (const t of ['sun', 'rain', 'earth', 'sea']) inv[t] = [...place.values()].filter((x) => x === t).length;
    return { n, ter, tgt, sol: place, inv, seed };
  }
  return null;
}

/** 學習路線：固定規格＋固定種子（原行為：seed+k 重試至多 12 次） */
export function generatePath(pathSeed: string, spec: FuyuSpec, fallbackIdx = 0): FuyuLevel {
  for (let k = 0; k < 12; k++) {
    const lv = generateFromSpec(spec, pathSeed + k);
    if (lv) return lv;
  }
  throw new Error(`學習路線 ${pathSeed} 生成失敗（fallback=${fallbackIdx}）`);
}

/** 隨機難度：規格與盤面都由種子決定（原型用 Date.now() 選規格，不可重現） */
export function generate(tier: 'l' | 'm' | 'h', seed: string): FuyuLevel {
  const num = seedToNum(seed);
  const spec = randomSpec(tier, makeRng(num));
  for (let k = 0; k < 8; k++) {
    const lv = generateFromSpec(spec, deriveNum(deriveNum(num, 77), k).toString(36));
    if (lv) return lv;
  }
  // 備用：固定極簡規格（單太陽單雨的 5×5）
  const lv = generateFromSpec({ n: 5, rock: [2, 3], sea: 0, tools: { sun: [1, 1], rain: [1, 1] }, tgt: 2 }, `fb-${num.toString(36)}`);
  if (lv) return lv;
  throw new Error(`fuyu 生成失敗：${tier}-${seed}`);
}

/** 驗證：內建解法通過判定（構造法；目標由解法的結果挑出） */
export function verify(level: FuyuLevel): VerifyResult {
  const j = judge(level, level.sol);
  if (!j.ok) return { ok: false, reason: '內建解法未滿足過關條件' };
  return { ok: true };
}
