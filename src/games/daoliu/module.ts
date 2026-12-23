// 五元導流的 GameModule。tier＝'l'|'m'|'h'（5/6/7 見方＋2/3/4 符文）；構造保證可解。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import { CYCLE, has } from '../../core/elements';
import type { Action, GameState } from './rules';
import { check, init, status, step } from './rules';
import { adjacent, generate, type Level, type Tier } from './generator';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  if (status(s) === 'won') return null;
  return { action: { type: 'hint' }, reason: '沿正確路線推進一步（或退回正確的岔口）。' };
}

/** 構造驗證：解路徑合法（相鄰、循環下一個、不重複、定長範圍）、起訖正確、符文在路徑內 */
function verify(level: Level): VerifyResult {
  const { n, sol, grid, runes, start, goal } = level;
  if (grid.length !== n * n) return { ok: false, reason: '網格大小不對' };
  if (grid.some((id) => !has(id))) return { ok: false, reason: `未知元素：${grid.join(',')}` };
  if (sol[0] !== start || sol[sol.length - 1] !== goal) return { ok: false, reason: '起訖位置不對' };
  if (new Set(sol).size !== sol.length) return { ok: false, reason: '路徑重複經過同一格' };
  const min = 2 * (n - 1) + 1;
  if (sol.length < min + 2 || sol.length > min + { l: 4, m: 6, h: 8 }[level.tier])
    return { ok: false, reason: `路徑長度 ${sol.length} 超出範圍` };
  if ((sol.length - min) % 2) return { ok: false, reason: '路徑長度奇偶不符' };
  for (let k = 0; k < sol.length; k++) {
    if (grid[sol[k]] !== CYCLE[k % 5]) return { ok: false, reason: `第 ${k + 1} 步的元素不符循環` };
    if (k > 0 && !adjacent(sol[k - 1], sol[k], n)) return { ok: false, reason: `第 ${k + 1} 步不相鄰` };
  }
  if (runes.some((r) => sol.indexOf(r) < 2 || sol.indexOf(r) > sol.length - 3))
    return { ok: false, reason: '符文不在路徑內部' };
  if (runes.length !== { l: 2, m: 3, h: 4 }[level.tier]) return { ok: false, reason: '符文數不對' };
  const again = generate(level.tier, level.seed);
  if (again.sol.join() !== level.sol.join() || again.runes.join() !== level.runes.join())
    return { ok: false, reason: '同種子無法重現' };
  return { ok: true };
}

export const daoliu: GameModule<Level, GameState, Action> = {
  key: 'daoliu',
  generatorVersion: GENERATOR_VERSION,
  tiers: ['l', 'm', 'h'],
  generate: (tier, seed) => generate(tier as Tier, seed),
  verify,
  init,
  step,
  status,
  hint,
};

export { check };
