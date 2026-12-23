// 五元獻祭——出題器（自原型移植）。目標＝成分 3~4（高階 4）個的合成元素；
// 每場儀式的祭品組合由成分摺疊而來（高階摺得更兇，逼你用合成祭品）；庫存加誘答祭品。
import { BASE_IDS, ELEMENTS, composition } from '../../core/elements';
import { makeRng, seedToNum, type Rng } from '../../core/rng';

export type Tier = 'l' | 'm' | 'h';

const BASE = BASE_IDS;
const DERIVED = ELEMENTS.map((e) => e.id).filter((x) => !BASE.includes(x));

const sortC = (a: string[]): string[] =>
  [...a].sort((x, y) => ELEMENTS.findIndex((e) => e.id === x) - ELEMENTS.findIndex((e) => e.id === y));

/** 一批祭品拆成基本元素的計數 */
export function tally(list: string[]): Record<string, number> {
  const c: Record<string, number> = {};
  for (const id of list) for (const b of composition(id)) c[b] = (c[b] ?? 0) + 1;
  return c;
}

export function sameTally(a: Record<string, number>, b: Record<string, number>): boolean {
  return BASE.every((x) => (a[x] ?? 0) === (b[x] ?? 0));
}

export interface Level {
  tier: Tier;
  seed: string;
  /** 每場儀式要召喚的目標（合成元素） */
  targets: string[];
  /** 每場儀式出題時準備的祭品組合（提示用） */
  plans: string[][];
  /** 祭品庫存 */
  inv: Record<string, number>;
  /** 初階多一個空位 */
  slack: number;
}

function foldPlan(R: Rng, T: string, targets: string[], tier: Tier): string[] {
  const items = [...composition(T)];
  const folds = tier === 'h' ? 9 : tier === 'm' ? 2 : 1;
  for (let f = 0; f < folds; f++) {
    const ok = R.shuf(DERIVED).filter(
      (D) =>
        D !== T &&
        !targets.includes(D) &&
        composition(D).length < items.filter((x) => BASE.includes(x)).length + 1 &&
        (() => {
          const pool = items.filter((x) => BASE.includes(x));
          return composition(D).every((b) => {
            const i = pool.indexOf(b);
            if (i < 0) return false;
            pool.splice(i, 1);
            return true;
          });
        })(),
    );
    if (!ok.length) break;
    const D = ok[0];
    composition(D).forEach((b) => items.splice(items.indexOf(b), 1));
    items.push(D);
  }
  return sortC(items);
}

export function generate(tier: Tier, seed: string): Level {
  const R = makeRng(seedToNum(seed));
  const k = { l: 2, m: 3, h: 3 }[tier];
  const sizes = { l: [3, 4], m: [3, 4], h: [4, 4] }[tier];
  const targets = R.shuf(
    DERIVED.filter((x) => composition(x).length >= sizes[0] && composition(x).length <= sizes[1]),
  ).slice(0, k);
  if (targets.length < k) throw new Error(`獻祭目標不足：${tier}/${seed}`);
  const plans = targets.map((T) => foldPlan(R, T, targets, tier));
  const inv: Record<string, number> = {};
  const add = (id: string) => (inv[id] = (inv[id] ?? 0) + 1);
  plans.flat().forEach(add);
  const decoyPool = [...BASE, ...DERIVED.filter((x) => composition(x).length === 2 && !targets.includes(x))];
  for (let d = 0; d < { l: 1, m: 2, h: 3 }[tier]; d++) add(R.pick(decoyPool));
  return { tier, seed, targets, plans, inv, slack: tier === 'l' ? 1 : 0 };
}

/** 環形位置（祭壇格子用） */
export function ringPos(n: number, r = 34): { x: number; y: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const t = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return { x: 50 + r * Math.cos(t), y: 50 + r * Math.sin(t) };
  });
}
