// 五元星陣——出題器（自原型移植）。五／六／七角星：隨機解→標滿記號→固定節點到唯一
// →依難度比例刪記號（每刪一個窮舉確認仍唯一）。
import { BASE_IDS, isGeneratePair } from '../../core/elements';
import { makeRng, seedToNum } from '../../core/rng';

export type Tier = 'l' | 'm' | 'h';

const BASE = BASE_IDS;

/** 兩端關係：same＝相同（無記號）、gen＝生（相鄰）、clash＝衝（不相鄰也不同） */
export function rel(a: string, b: string): 'same' | 'gen' | 'clash' {
  if (a === b) return 'same';
  return isGeneratePair(a, b) ? 'gen' : 'clash';
}

export interface Edge {
  e: [number, number];
  k: 'ring' | 'inner';
}

export interface Level {
  tier: Tier;
  seed: string;
  n: number;
  edges: Edge[];
  /** 每條線的記號；null＝無限制 */
  labels: ('gen' | 'clash' | null)[];
  sol: string[];
  /** 固定（外框加粗）的節點 */
  locked: boolean[];
  /** 初始托盤（未固定元素，已洗牌） */
  tray: string[];
}

export function layout(t: Tier): { n: number; edges: Edge[] } {
  const n = { l: 5, m: 6, h: 7 }[t];
  const ring: Edge[] = [];
  const inner: Edge[] = [];
  for (let i = 0; i < n; i++) {
    ring.push({ e: [i, (i + 1) % n], k: 'ring' });
    inner.push({ e: [i, (i + 2) % n], k: 'inner' });
  }
  return { n, edges: [...ring, ...inner] };
}

/** 多重集排列窮舉（free 節點的擺法） */
export function* arrangements(pool: string[]): Generator<string[]> {
  const cnt = new Map<string, number>();
  for (const x of pool) cnt.set(x, (cnt.get(x) ?? 0) + 1);
  const keys = [...cnt.keys()];
  const cur: string[] = [];
  function* go(): Generator<string[]> {
    if (cur.length === pool.length) {
      yield [...cur];
      return;
    }
    for (const k of keys) {
      const c = cnt.get(k)!;
      if (c) {
        cnt.set(k, c - 1);
        cur.push(k);
        yield* go();
        cur.pop();
        cnt.set(k, c);
      }
    }
  }
  yield* go();
}

/** 滿足所有記號的擺法數（limit＝提早截止） */
export function countSolutions(
  edges: Edge[],
  labels: ('gen' | 'clash' | null)[],
  locked: boolean[],
  sol: string[],
  limit = Infinity,
): number {
  const free = sol.map((_, i) => i).filter((i) => !locked[i]);
  const pool = free.map((i) => sol[i]);
  let c = 0;
  for (const arr of arrangements(pool)) {
    const a = [...sol];
    free.forEach((i, k) => (a[i] = arr[k]));
    if (labels.every((r, ei) => !r || rel(a[edges[ei].e[0]], a[edges[ei].e[1]]) === r)) {
      if (++c >= limit) return c;
    }
  }
  return c;
}

export function generate(tier: Tier, seed: string): Level {
  const R = makeRng(seedToNum(seed));
  const L = layout(tier);
  let sol: string[];
  do {
    sol = Array.from({ length: L.n }, () => R.pick(BASE));
  } while (BASE.some((b) => sol.filter((x) => x === b).length > 2) || new Set(sol).size < Math.min(5, L.n - 1));
  const labels = L.edges.map(({ e }) => {
    const r = rel(sol[e[0]], sol[e[1]]);
    return r === 'same' ? null : r;
  });
  const locked = sol.map(() => false);
  locked[R.int(0, L.n - 1)] = true;
  while (countSolutions(L.edges, labels, locked, sol, 2) > 1) {
    const free = locked.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    locked[R.shuf(free)[0]] = true;
  }
  const keep = { l: 0.55, m: 0.25, h: 0 }[tier]; // 額外保留的記號比例（幫助）
  for (const ei of R.shuf(labels.map((_, i) => i))) {
    if (!labels[ei] || R.f() < keep) continue;
    const s = labels[ei];
    labels[ei] = null;
    if (countSolutions(L.edges, labels, locked, sol, 2) > 1) labels[ei] = s;
  }
  return {
    tier,
    seed,
    n: L.n,
    edges: L.edges,
    labels,
    sol,
    locked,
    tray: R.shuf(sol.filter((_, i) => !locked[i])),
  };
}

/** 節點在 0~100 版面上的位置（畫面用） */
export function ringPos(n: number, r = 38): { x: number; y: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const t = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return { x: 50 + r * Math.cos(t), y: 50 + r * Math.sin(t) };
  });
}
