// 五元環陣——出題器（自原型移植）。在基本配方圖上隨機走一圈封閉路徑：
// 每對相鄰都要有配方、產物種類夠多；產物即陣心目標。
import { BASE_IDS, RECIPES, react } from '../../core/elements';
import { ELEMENTS } from '../../core/elements';
import { makeRng, seedToNum } from '../../core/rng';

export type Tier = 'l' | 'm' | 'h';

const BASE = BASE_IDS;

/** 只用得到基本元素間的配方（本款的參考表） */
export const BR = RECIPES.filter((r) => BASE.includes(r.a) && BASE.includes(r.b));

const sortC = (a: string[]): string[] =>
  [...a].sort((x, y) => ELEMENTS.findIndex((e) => e.id === x) - ELEMENTS.findIndex((e) => e.id === y));

export interface Level {
  tier: Tier;
  seed: string;
  n: number;
  sol: string[];
  locked: boolean[];
  tray: string[];
  /** 陣心要求（排序過的產物多重集） */
  target: string[];
}

export function generate(tier: Tier, seed: string): Level {
  const R = makeRng(seedToNum(seed));
  const n = { l: 4, m: 5, h: 6 }[tier];
  let sol: string[] | null = null;
  let prods: string[] = [];
  for (let k = 0; k < 3000 && !sol; k++) {
    const s = [R.pick(BASE)];
    for (let i = 1; i < n; i++) s.push(R.pick(BASE.filter((x) => react(s[i - 1], x))));
    if (!react(s[n - 1], s[0])) continue;
    prods = s.map((v, i) => react(v, s[(i + 1) % n])!);
    if (new Set(prods).size >= Math.min(4, n - 1) && new Set(s).size >= 3) sol = s;
  }
  if (!sol) throw new Error(`環陣生成失敗：${tier}/${seed}`);
  const locked = sol.map(() => false);
  if (tier !== 'h') locked[R.int(0, n - 1)] = true;
  return {
    tier,
    seed,
    n,
    sol,
    locked,
    tray: R.shuf(sol.filter((_, i) => !locked[i])),
    target: sortC(prods),
  };
}

/** 環上每條邊的產物；'dead'＝無反應；null＝尚未填滿 */
export function productsOf(nodes: (string | null)[], n: number): (string | 'dead' | null)[] {
  return nodes.map((v, i) => {
    const w = nodes[(i + 1) % n];
    return v && w ? (react(v, w) ?? 'dead') : null;
  });
}

/** 節點位置（畫面用） */
export function ringPos(n: number, r = 37): { x: number; y: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const t = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return { x: 50 + r * Math.cos(t), y: 50 + r * Math.sin(t) };
  });
}
