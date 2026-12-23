// 五元歐拉——出題器（自原型移植）。兩個正交拉丁方陣（元素＋等級）疊成 n×n：
// n=4 用 GF(4)，其餘用模算術；隨機行列重排與元素對應後，逐一刪線索並以回溯計數保唯一。
import { BASE_IDS } from '../../core/elements';
import { makeRng, seedToNum } from '../../core/rng';

export type Tier = 'l' | 'm' | 'h';

const CYC = BASE_IDS;
const GF4 = [
  [0, 0, 0, 0],
  [0, 1, 2, 3],
  [0, 2, 3, 1],
  [0, 3, 1, 2],
];

export interface Cell {
  e: number;
  l: number;
}

function eulerBase(n: number): { A: number[][]; B: number[][] } {
  const A: number[][] = [];
  const B: number[][] = [];
  for (let r = 0; r < n; r++) {
    A.push([]);
    B.push([]);
    for (let c = 0; c < n; c++) {
      if (n === 4) {
        A[r].push(r ^ c);
        B[r].push(GF4[2][r] ^ c);
      } else {
        A[r].push((r + c) % n);
        B[r].push((2 * r + c) % n);
      }
    }
  }
  return { A, B };
}

/** 完成數計數（giv[i].e/l＝-1 表示未給；MRV 剪枝；limit 提早截止） */
export function eulerCount(n: number, giv: Cell[], limit = 2): number {
  const ce = Array(n * n).fill(-1);
  const cl = Array(n * n).fill(-1);
  const rowE = Array(n).fill(0);
  const colE = Array(n).fill(0);
  const rowL = Array(n).fill(0);
  const colL = Array(n).fill(0);
  const pair = new Set<number>();
  let found = 0;
  const cand = (i: number): [number, number][] => {
    const r = Math.floor(i / n);
    const c = i % n;
    const o: [number, number][] = [];
    for (let e = 0; e < n; e++) {
      if (giv[i].e >= 0 && giv[i].e !== e) continue;
      if (((rowE[r] | colE[c]) >> e) & 1) continue;
      for (let l = 0; l < n; l++) {
        if (giv[i].l >= 0 && giv[i].l !== l) continue;
        if (((rowL[r] | colL[c]) >> l) & 1) continue;
        if (pair.has(e * n + l)) continue;
        o.push([e, l]);
      }
    }
    return o;
  };
  const set = (i: number, e: number, l: number, on: boolean): void => {
    const r = Math.floor(i / n);
    const c = i % n;
    rowE[r] ^= 1 << e;
    colE[c] ^= 1 << e;
    rowL[r] ^= 1 << l;
    colL[c] ^= 1 << l;
    if (on) pair.add(e * n + l);
    else pair.delete(e * n + l);
    ce[i] = on ? e : -1;
    cl[i] = on ? l : -1;
  };
  (function go(left: number): void {
    if (found >= limit) return;
    if (!left) {
      found++;
      return;
    }
    let best = -1;
    let bc: [number, number][] | null = null;
    for (let i = 0; i < n * n; i++) {
      if (ce[i] >= 0) continue;
      const o = cand(i);
      if (!o.length) return;
      if (!bc || o.length < bc.length) {
        best = i;
        bc = o;
        if (o.length === 1) break;
      }
    }
    for (const [e, l] of bc!) {
      set(best, e, l, true);
      go(left - 1);
      set(best, e, l, false);
      if (found >= limit) return;
    }
  })(n * n);
  return found;
}

export interface Level {
  tier: Tier;
  seed: string;
  n: number;
  /** 本陣使用的 n 種基本元素（依 CYC 順序） */
  syms: string[];
  sol: Cell[];
  /** 線索（-1＝未給） */
  giv: Cell[];
}

export function generate(tier: Tier, seed: string): Level {
  const R = makeRng(seedToNum(seed));
  const n = { l: 3, m: 4, h: 5 }[tier];
  const { A, B } = eulerBase(n);
  const rp = R.shuf([...Array(n).keys()]);
  const cp = R.shuf([...Array(n).keys()]);
  const ea = R.shuf([...Array(n).keys()]);
  const la = R.shuf([...Array(n).keys()]);
  const tr = R.f() < 0.5;
  const sol: Cell[] = [];
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const rr = tr ? cp[c] : rp[r];
      const cc = tr ? rp[r] : cp[c];
      sol.push({ e: ea[A[rr][cc]], l: la[B[rr][cc]] });
    }
  // 原型在此對每個元素各洗一次 CYC（獨立抽樣，可能少於 n 個）；正式版改為一次抽取固定 n 個
  const syms = R.shuf(CYC).slice(0, n);
  const giv = sol.map((s) => ({ e: s.e, l: s.l }));
  const keep = { l: 0.35, m: 0.15, h: 0 }[tier];
  for (const k of R.shuf([...Array(n * n * 2).keys()])) {
    const i = k >> 1;
    const key = k & 1 ? 'l' : 'e';
    if (R.f() < keep) continue;
    const old = giv[i][key as 'e' | 'l'];
    giv[i][key as 'e' | 'l'] = -1;
    if (eulerCount(n, giv) > 1) giv[i][key as 'e' | 'l'] = old;
  }
  return { tier, seed, n, syms, sol, giv };
}
