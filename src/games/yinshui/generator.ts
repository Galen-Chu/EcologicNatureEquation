// 五元引水——出題器（自原型移植）。從水源做隨機 Prim 生成樹（壓低十字管比例）
// → 葉節點為農田 → 非固定格隨機旋轉打亂（構造保證可解）。重試以派生種子。
import { deriveNum, makeRng, seedToNum } from '../../core/rng';

export type Tier = 'l' | 'm' | 'h';

export const U = 1;
export const Rt = 2;
export const D = 4;
export const L = 8;
export const DIRB = [U, Rt, D, L];
export const DR = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];
export const OPP: Record<number, number> = { 1: 4, 2: 8, 4: 1, 8: 2 };

export function rot(m: number, k: number): number {
  for (let i = 0; i < k; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
}

const SPEC: Record<Tier, { n: number; lock: number }> = { l: { n: 4, lock: 0 }, m: { n: 5, lock: 0 }, h: { n: 6, lock: 3 } };

export interface Level {
  tier: Tier;
  seed: string;
  n: number;
  /** 解（每格連接位元） */
  sol: number[];
  /** 打亂後的起始狀態 */
  start: number[];
  /** 水源格 */
  src: number;
  /** 固定不旋轉的格子 */
  locks: number[];
}

function tryGenerate(tier: Tier, seedNum: number): Level | null {
  const R = makeRng(seedNum);
  const { n, lock } = SPEC[tier];
  const N2 = n * n;
  const interior = [...Array(N2).keys()].filter((i) => {
    const r = Math.floor(i / n);
    const c = i % n;
    return r > 0 && c > 0 && r < n - 1 && c < n - 1;
  });
  const src = R.pick(interior.length ? interior : [0]);
  const m = Array(N2).fill(0);
  const seen = new Set([src]);
  const front: [number, number, number][] = [];
  const push = (i: number): void => {
    for (let d = 0; d < 4; d++) {
      const r = Math.floor(i / n) + DR[d][0];
      const c = (i % n) + DR[d][1];
      if (r >= 0 && c >= 0 && r < n && c < n) front.push([i, d, r * n + c]);
    }
  };
  push(src);
  while (front.length) {
    const k = Math.floor(R.f() * front.length);
    const [i, d, j] = front.splice(k, 1)[0];
    if (seen.has(j)) continue;
    // 避免太多四向交叉
    if (m[i] === 15 - DIRB[d] && R.f() < 0.85) continue;
    seen.add(j);
    m[i] |= DIRB[d];
    m[j] |= OPP[DIRB[d]];
    push(j);
  }
  if (seen.size < N2) return null;
  const locks = new Set(
    R.shuf(
      [...Array(N2).keys()].filter((i) => i !== src && [3, 5, 6, 9, 10, 12].includes(m[i])),
    ).slice(0, lock),
  );
  const start = m.map((v, i) => (locks.has(i) || i === src ? v : rot(v, R.int(0, 3))));
  if (start.every((v, i) => v === m[i])) return null;
  return { tier, seed: '', n, sol: m, start, src, locks: [...locks] };
}

export function generate(tier: Tier, seed: string): Level {
  const seedNum = seedToNum(seed);
  for (let attempt = 0; attempt < 20; attempt++) {
    const lv = tryGenerate(tier, deriveNum(seedNum, attempt));
    if (lv) {
      lv.seed = seed;
      return lv;
    }
  }
  throw new Error(`引水生成失敗：${tier}/${seed}`);
}

/** 水流：從水源漫流；回傳濕格與漏水數 */
export function flow(n: number, cur: number[], src: number): { wet: Set<number>; leaks: number } {
  const wet = new Set([src]);
  const q = [src];
  let leaks = 0;
  while (q.length) {
    const i = q.pop()!;
    for (let d = 0; d < 4; d++) {
      if (!(cur[i] & DIRB[d])) continue;
      const r = Math.floor(i / n) + DR[d][0];
      const c = (i % n) + DR[d][1];
      if (r < 0 || c < 0 || r >= n || c >= n) {
        leaks++;
        continue;
      }
      const j = r * n + c;
      if (!(cur[j] & OPP[DIRB[d]])) {
        leaks++;
        continue;
      }
      if (!wet.has(j)) {
        wet.add(j);
        q.push(j);
      }
    }
  }
  return { wet, leaks };
}
