// 五元拼地——出題器（自原型移植）。隨機岩石、預置地塊、每回合二選一序列、訂單；
// 電腦（同樣地塊、貪心放置）的分數作為星等門檻。
import { BASE_IDS, RECIPES, react } from '../../core/elements';
import { makeRng, seedToNum } from '../../core/rng';

export type Tier = 'l' | 'm' | 'h';

const BASE = BASE_IDS;
export const BR = RECIPES.filter((r) => BASE.includes(r.a) && BASE.includes(r.b));

const SPEC: Record<Tier, { n: number; rock: number; pre: number; orders: number }> = {
  l: { n: 4, rock: 0, pre: 1, orders: 2 },
  m: { n: 5, rock: 2, pre: 2, orders: 3 },
  h: { n: 6, rock: 4, pre: 3, orders: 3 },
};

export interface Order {
  e: string;
  c: number;
}

export interface Level {
  tier: Tier;
  seed: string;
  n: number;
  /** 初始地圖：null＝空地、'rock'＝岩石、元素＝預置 */
  g: (string | null)[];
  preset: number[];
  offers: [string, string][];
  orders: Order[];
}

export function generate(tier: Tier, seed: string): Level {
  const R = makeRng(seedToNum(seed));
  const { n, rock, pre, orders } = SPEC[tier];
  const g: (string | null)[] = Array(n * n).fill(null);
  const free = R.shuf([...Array(n * n).keys()]);
  for (let k = 0; k < rock; k++) g[free.pop()!] = 'rock';
  const preset: number[] = [];
  for (let k = 0; k < pre; k++) {
    const i = free.pop()!;
    g[i] = R.pick(BASE);
    preset.push(i);
  }
  const turns = g.filter((x) => !x).length;
  const offers: [string, string][] = [];
  for (let t = 0; t < turns; t++) {
    const a = R.pick(BASE);
    let b = R.pick(BASE);
    if (b === a) b = R.pick(BASE);
    offers.push([a, b]);
  }
  const prods = R.shuf([...new Set(BR.map((r) => r.result))]).slice(0, orders);
  const ord: Order[] = prods.map((p) => ({ e: p, c: tier === 'l' ? 2 : R.int(2, 3) }));
  return { tier, seed, n, g, preset, offers, orders: ord };
}

export interface Pair {
  i: number;
  j: number;
  p: string | null;
}

export function pairs(n: number, g: (string | null)[]): Pair[] {
  const out: Pair[] = [];
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n);
    const c = i % n;
    for (const j of [c < n - 1 ? i + 1 : -1, r < n - 1 ? i + n : -1]) {
      if (j < 0) continue;
      const a = g[i];
      const b = g[j];
      if (!a || !b || a === 'rock' || b === 'rock') continue;
      out.push({ i, j, p: react(a, b) });
    }
  }
  return out;
}

export interface Score {
  adj: number;
  variety: number;
  ord: number;
  total: number;
  made: Record<string, number>;
  ps: Pair[];
}

export function scoreOf(M: Level, g: (string | null)[]): Score {
  const ps = pairs(M.n, g);
  const made: Record<string, number> = {};
  let adj = 0;
  for (const x of ps) {
    if (x.p) {
      adj += 2;
      made[x.p] = (made[x.p] ?? 0) + 1;
    } else adj -= 1;
  }
  const variety = Object.keys(made).length * 3;
  const ord = M.orders.filter((o) => (made[o.e] ?? 0) >= o.c).length * 6;
  return { adj, variety, ord, total: adj + variety + ord, made, ps };
}

/** 電腦：同樣地塊、貪心放置（每次放使總分最高的格子） */
export function botPlay(M: Level): number {
  const g = [...M.g];
  for (const off of M.offers) {
    let best: { s: number; i: number; e: string } | null = null;
    for (const e of new Set(off))
      for (let i = 0; i < g.length; i++) {
        if (g[i]) continue;
        g[i] = e;
        const s = scoreOf(M, g).total;
        g[i] = null;
        if (!best || s > best.s) best = { s, i, e };
      }
    g[best!.i] = best!.e;
  }
  return scoreOf(M, g).total;
}

/** 目前選中地塊的建議位置（貪心一步） */
export function bestCell(M: Level, g: (string | null)[], e: string): number {
  let best: { s: number; i: number } | null = null;
  for (let i = 0; i < g.length; i++) {
    if (g[i]) continue;
    g[i] = e;
    const s = scoreOf(M, g).total;
    g[i] = null;
    if (best === null || s > best.s) best = { s, i };
  }
  return best ? best.i : -1;
}
