// 五元村落——出題器（自原型移植）。隨機答案 → 產生所有真線索（加權）→
// 逐條加入直到唯一 → 逐條刪除仍唯一者（每條線索都有用）。
import { BASE_IDS, has } from '../../core/elements';
import { makeRng, seedToNum } from '../../core/rng';

export type Tier = 'l' | 'm' | 'h';

const BASE = BASE_IDS;
export const TIMES = ['清晨', '正午', '黃昏', '夜晚', '深夜'];
export const PRODS = ['flower', 'mushroom', 'island', 'cloud', 'river', 'mud', 'rainbow'];

const SPEC: Record<Tier, { k: number; C: number }> = { l: { k: 3, C: 2 }, m: { k: 4, C: 3 }, h: { k: 5, C: 3 } };

const PM: Record<number, number[][]> = {};
export function perms(k: number): number[][] {
  if (PM[k]) return PM[k];
  const out: number[][] = [];
  const a = [...Array(k).keys()];
  (function go(i: number): void {
    if (i === k) {
      out.push([...a]);
      return;
    }
    for (let j = i; j < k; j++) {
      [a[i], a[j]] = [a[j], a[i]];
      go(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
  })(0);
  PM[k] = out;
  return out;
}

export type ClueType = 'same' | 'not' | 'pos' | 'left' | 'imm' | 'next' | 'end';

export interface Clue {
  t: ClueType;
  a: [number, number];
  b: [number, number] | null;
  p?: number;
  k?: number;
  w?: number;
}

/** pos[cat][val]＝戶籍；未指定的類別視為未知（線索不限制） */
export function holds(cl: Clue, pos: (number[] | undefined)[]): boolean {
  const pa = pos[cl.a[0]]?.[cl.a[1]];
  const pb = cl.b ? pos[cl.b[0]]?.[cl.b[1]] : 0;
  if (pa === undefined || pb === undefined) return true;
  switch (cl.t) {
    case 'same':
      return pa === pb;
    case 'not':
      return pa !== pb;
    case 'pos':
      return pa === cl.p;
    case 'left':
      return pa < pb;
    case 'imm':
      return pa + 1 === pb;
    case 'next':
      return Math.abs(pa - pb) === 1;
    case 'end':
      return pa === 0 || pa === cl.k! - 1;
  }
}

/** 解數（依類別排列＋線索剪枝；limit 提早截止） */
export function count(k: number, C: number, clues: Clue[], limit = 2): number {
  const P = perms(k);
  const pos: (number[] | undefined)[] = [];
  let n = 0;
  const by = [...Array(C)].map((_, c) =>
    clues.filter((cl) => Math.max(cl.a[0], cl.b ? cl.b[0] : 0) === c),
  );
  (function go(c: number): void {
    if (n >= limit) return;
    if (c === C) {
      n++;
      return;
    }
    for (const p of P) {
      const inv: number[] = [];
      p.forEach((v, h) => (inv[v] = h));
      pos[c] = inv;
      if (by[c].every((cl) => holds(cl, pos))) go(c + 1);
      if (n >= limit) break;
    }
    pos[c] = undefined;
  })(0);
  return n;
}

export interface Level {
  tier: Tier;
  seed: string;
  k: number;
  C: number;
  /** vals[cat][valueIndex]＝值（元素 id 或作息文字） */
  vals: string[][];
  /** sol[cat][valueIndex]＝戶籍 */
  sol: number[][];
  clues: Clue[];
}

export function generate(tier: Tier, seed: string): Level {
  const R = makeRng(seedToNum(seed));
  const { k, C } = SPEC[tier];
  const vals = [R.shuf(BASE).slice(0, k), R.shuf(PRODS).slice(0, k), R.shuf(TIMES).slice(0, k)].slice(0, C);
  const sol = [...Array(C)].map(() => R.shuf([...Array(k).keys()]));
  const pool: Clue[] = [];
  for (let c = 0; c < C; c++)
    for (let v = 0; v < k; v++) {
      const h = sol[c][v];
      pool.push({ t: 'pos', a: [c, v], b: null, p: h, w: 1 });
      if (h === 0 || h === k - 1) pool.push({ t: 'end', a: [c, v], b: null, k, w: 2 });
      for (let d = 0; d < C; d++)
        for (let u = 0; u < k; u++) {
          if (d === c && u === v) continue;
          const g = sol[d][u];
          if (d > c && g === h) pool.push({ t: 'same', a: [c, v], b: [d, u], w: 3 });
          if (d > c && g !== h) pool.push({ t: 'not', a: [c, v], b: [d, u], w: 1 });
          if (h < g) pool.push({ t: 'left', a: [c, v], b: [d, u], w: 2 });
          if (h + 1 === g) pool.push({ t: 'imm', a: [c, v], b: [d, u], w: 3 });
          if (h < g && g - h === 1 && d !== c) pool.push({ t: 'next', a: [c, v], b: [d, u], w: 2 });
        }
    }
  const order = pool
    .map((x) => ({ x, r: R.f() * (x.w ?? 1) }))
    .sort((a, b) => b.r - a.r)
    .map((o) => o.x);
  let clues: Clue[] = [];
  let cur = count(k, C, [], 3000);
  for (const cl of order) {
    if (cur <= 1) break;
    clues.push(cl);
    const n = count(k, C, clues, 3000);
    if (n < cur || n >= 3000) cur = n;
    else clues.pop();
  }
  for (const cl of R.shuf([...clues])) {
    const t = clues.filter((x) => x !== cl);
    if (count(k, C, t) === 1) clues = t;
  }
  return { tier, seed, k, C, vals, sol, clues: R.shuf(clues) };
}

export function valsOk(level: Level): boolean {
  for (let c = 0; c < level.C; c++) {
    if (level.vals[c].length !== level.k) return false;
    if (new Set(level.vals[c]).size !== level.k) return false;
    if (c === 0 && level.vals[c].some((x) => !has(x))) return false;
    if (c === 1 && level.vals[c].some((x) => !has(x))) return false;
  }
  return true;
}
