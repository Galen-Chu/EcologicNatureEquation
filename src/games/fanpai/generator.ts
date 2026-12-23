// 五元翻牌——出題器（自原型移植）。從配方抽不重複的組合作為訂單 → 拆成材料牌＋枯葉 → 洗牌。
import { BASE_IDS, RECIPES, react } from '../../core/elements';
import { makeRng, seedToNum } from '../../core/rng';

export type Tier = 'l' | 'm' | 'h';

const BASE = BASE_IDS;
export const BR = RECIPES.filter((r) => BASE.includes(r.a) && BASE.includes(r.b));
export const LV2 = RECIPES.filter((r) => !(BASE.includes(r.a) && BASE.includes(r.b)));
/** 枯葉：本款專屬的干擾牌（非 data 元素） */
export const LEAF = 'leaf';

const SPEC: Record<Tier, { pairs: number; lv2: number; dec: number; c: number }> = {
  l: { pairs: 5, lv2: 0, dec: 2, c: 4 },
  m: { pairs: 7, lv2: 0, dec: 2, c: 4 },
  h: { pairs: 9, lv2: 3, dec: 2, c: 5 },
};

export interface Level {
  tier: Tier;
  seed: string;
  /** 牌堆（元素 id 或 'leaf'），已洗牌 */
  cards: string[];
  /** 每列幾張牌 */
  c: number;
  /** 選中的配方（訂單的來源） */
  chosen: { a: string; b: string; result: string }[];
  /** 訂單：要合成出的元素 */
  need: string[];
}

export function generate(tier: Tier, seed: string): Level {
  const R = makeRng(seedToNum(seed));
  const { pairs, lv2, dec, c } = SPEC[tier];
  const chosen = [...R.shuf(LV2).slice(0, lv2), ...R.shuf(BR).slice(0, pairs - lv2)];
  const cards = R.shuf([...chosen.flatMap((r) => [r.a, r.b]), ...Array(dec).fill(LEAF)]);
  return { tier, seed, cards, c, chosen, need: chosen.map((r) => r.result) };
}

/** 剩下的牌還有沒有配得出訂單需要的組合 */
export function canPair(list: string[], need: string[]): boolean {
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const r = react(list[i], list[j]);
      if (r && need.includes(r)) return true;
    }
  return false;
}
