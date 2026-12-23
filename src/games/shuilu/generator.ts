// 五元水路——出題器（自原型移植）。蛇行漢米頓路徑＋大量 backbite 隨機化 →
// 切成長度 ≥3 的段 → 每段配一條基本配方，兩端放材料（構造保證可解）。
import { BASE_IDS, RECIPES, react } from '../../core/elements';
import { makeRng, seedToNum, type Rng } from '../../core/rng';

export type Tier = 'l' | 'm' | 'h';

const BASE = BASE_IDS;
export const BR = RECIPES.filter((r) => BASE.includes(r.a) && BASE.includes(r.b));

const SPEC: Record<Tier, { n: number; k: number }> = { l: { n: 5, k: 4 }, m: { n: 6, k: 5 }, h: { n: 7, k: 7 } };

export function nb4(n: number, i: number): number[] {
  const r = Math.floor(i / n);
  const c = i % n;
  const o: number[] = [];
  if (r > 0) o.push(i - n);
  if (r < n - 1) o.push(i + n);
  if (c > 0) o.push(i - 1);
  if (c < n - 1) o.push(i + 1);
  return o;
}

/** 隨機漢米頓路徑：蛇行起手，再以 backbite 移動隨機化 */
function hamPath(R: Rng, n: number): number[] {
  const p: number[] = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) p.push(r * n + (r % 2 ? n - 1 - c : c));
  for (let s = 0; s < n * n * 60; s++) {
    if (R.f() < 0.5) p.reverse();
    const end = p[p.length - 1];
    const nbr = R.pick(nb4(n, end));
    const j = p.indexOf(nbr);
    if (j === p.length - 2) continue;
    const head = p.slice(0, j + 1);
    const tail = p.slice(j + 1).reverse();
    p.length = 0;
    p.push(...head, ...tail);
  }
  return p;
}

export interface Endpoint {
  cell: number;
  e: string;
}

export interface Level {
  tier: Tier;
  seed: string;
  n: number;
  /** 出題時的完整水路切段（格子序） */
  segs: number[][];
  eps: Endpoint[];
  /** 目標產物（排序過） */
  targets: string[];
}

export function generate(tier: Tier, seed: string): Level {
  const R = makeRng(seedToNum(seed));
  const { n, k } = SPEC[tier];
  for (let t = 0; t < 200; t++) {
    const p = hamPath(R, n);
    const L = n * n;
    const cuts = new Set<number>();
    while (cuts.size < k - 1) cuts.add(R.int(3, L - 3));
    const cs = [0, ...[...cuts].sort((a, b) => a - b), L];
    const segs: number[][] = [];
    let ok = true;
    for (let i = 0; i < k; i++) {
      const s = p.slice(cs[i], cs[i + 1]);
      if (s.length < 3) {
        ok = false;
        break;
      }
      segs.push(s);
    }
    if (!ok) continue;
    const rec = segs.map(() => R.pick(BR));
    if (new Set(rec.map((r) => r.result)).size < Math.min(k - 1, 5)) continue;
    const eps: Endpoint[] = [];
    segs.forEach((s, i) => {
      const [a, b] = R.f() < 0.5 ? [rec[i].a, rec[i].b] : [rec[i].b, rec[i].a];
      eps.push({ cell: s[0], e: a }, { cell: s[s.length - 1], e: b });
    });
    return { tier, seed, n, segs, eps, targets: rec.map((r) => r.result).sort() };
  }
  throw new Error(`水路生成失敗：${tier}/${seed}`);
}

export { react };
