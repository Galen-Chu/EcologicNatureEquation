// 五元導流——出題器（自原型移植）。在 n×n 網格上以 DFS 生出一條定長自迴避路徑
// （左下太陽→右上陣心），路徑上依生態循環排元素；指定數量符文格必須經過。
import { BASE_IDS, CYCLE } from '../../core/elements';
import { makeRng, seedToNum } from '../../core/rng';

export type Tier = 'l' | 'm' | 'h';

const BASE = BASE_IDS;

export interface Level {
  tier: Tier;
  seed: string;
  n: number;
  /** n*n 格的元素（路徑上依循環排列，其餘隨機） */
  grid: string[];
  /** 出題時準備的完整路徑（格號） */
  sol: number[];
  /** 必須經過的符文格 */
  runes: number[];
  start: number;
  goal: number;
}

export function generate(tier: Tier, seed: string): Level {
  const R = makeRng(seedToNum(seed));
  const n = { l: 5, m: 6, h: 7 }[tier];
  const nr = { l: 2, m: 3, h: 4 }[tier];
  const s = (n - 1) * n;
  const g = n - 1;
  const min = 2 * (n - 1) + 1;
  const lo = min + 2;
  const hi = min + { l: 4, m: 6, h: 8 }[tier];
  const nb = (i: number): number[] => {
    const r = Math.floor(i / n);
    const c = i % n;
    const o: number[] = [];
    if (r > 0) o.push(i - n);
    if (r < n - 1) o.push(i + n);
    if (c > 0) o.push(i - 1);
    if (c < n - 1) o.push(i + 1);
    return o;
  };
  const dist = (i: number): number => Math.floor(i / n) + (n - 1 - (i % n));
  let sol: number[] | null = null;
  for (let tries = 0; tries < 50 && !sol; tries++) {
    const want = R.int(lo, hi);
    if ((want - min) % 2) continue; // 網格奇偶性：路徑長度必須同奇偶
    const path = [s];
    const used = new Set([s]);
    let steps = 0;
    const dfs = (): boolean => {
      if (++steps > 30000) return false;
      const cur = path[path.length - 1];
      if (cur === g) return path.length === want;
      for (const x of R.shuf(nb(cur))) {
        if (used.has(x) || path.length + 1 + dist(x) > want) continue;
        path.push(x);
        used.add(x);
        if (dfs()) return true;
        path.pop();
        used.delete(x);
      }
      return false;
    };
    if (dfs()) sol = [...path];
  }
  if (!sol) throw new Error(`導流生成失敗：${tier}/${seed}`);
  const grid = Array.from({ length: n * n }, () => R.pick(BASE));
  sol.forEach((c, i) => (grid[c] = CYCLE[i % 5]));
  const runes = new Set(R.shuf(sol.slice(2, -2)).slice(0, nr));
  return { tier, seed, n, grid, sol, runes: [...runes], start: s, goal: g };
}

/** 位置約束：格子是否在網格內相鄰（走一步） */
export function adjacent(a: number, b: number, n: number): boolean {
  return (
    Math.abs(a - b) === n ||
    (Math.abs(a - b) === 1 && Math.floor(a / n) === Math.floor(b / n))
  );
}
