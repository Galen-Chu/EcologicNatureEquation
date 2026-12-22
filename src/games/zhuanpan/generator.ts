// 生成器（構造法，docs/05 §3「倒推」）：從全森林倒著按亂，保證有解。
// 與原型差異：失敗重試改用 deriveNum(seed, attempt) 派生子種子（原型用 Math.random 重取，
// 無法重現），因此 generatorVersion 從原型起算為 1。
import { deriveNum, makeRng, seedToNum, type Rng } from '../../core/rng';
import type { VerifyResult } from '../../core/game';
import type { Level, Tier } from './rules';
import { GOAL, affects, applyPressVector, isSolved } from './rules';
import { solve } from './solver';

export const GENERATOR_VERSION = 1;

const TIER_SPEC: Record<Tier, { n: number; k: [number, number] }> = {
  l: { n: 3, k: [3, 4] },
  m: { n: 4, k: [5, 7] },
  h: { n: 5, k: [9, 12] },
};

function build(tier: Tier, R: Rng): number[] {
  const { n, k } = TIER_SPEC[tier];
  const cur = Array<number>(n * n).fill(GOAL);
  const cells = R.shuf([...Array(n * n).keys()]).slice(0, R.int(k[0], k[1]));
  for (const i of cells) {
    const t = R.int(1, 4);
    for (let q = 0; q < t; q++) for (const j of affects(n, i)) cur[j] = (cur[j] + 4) % 5;
  }
  return cur;
}

export function generate(tier: Tier, seed: string): Level {
  const num = seedToNum(seed);
  for (let attempt = 0; attempt < 50; attempt++) {
    const cur = build(tier, makeRng(deriveNum(num, attempt)));
    if (!isSolved(cur)) return { n: TIER_SPEC[tier].n, start: cur, seed };
  }
  return fallback(tier, seed);
}

/** 備用構造（docs/05 §2）：最簡單的合法題——中央格被按 1 次 */
function fallback(tier: Tier, seed: string): Level {
  const n = TIER_SPEC[tier].n;
  const x = Array<number>(n * n).fill(0);
  x[Math.floor(n * n / 2)] = 1;
  return { n, start: applyPressVector(n, Array<number>(n * n).fill(GOAL), x), seed };
}

/** 驗證：不是已完成＋求解器有解（構造法已保證，這裡獨立複核） */
export function verify(level: Level): VerifyResult {
  if (isSolved(level.start)) return { ok: false, reason: '開局已是完成狀態' };
  const x = solve(level.n, level.start);
  if (!x) return { ok: false, reason: '求解器判定無解' };
  const after = applyPressVector(level.n, level.start, x);
  if (!isSolved(after)) return { ok: false, reason: '求解向量套用後未達成目標' };
  return { ok: true, par: x.reduce((a, b) => a + b, 0) };
}
