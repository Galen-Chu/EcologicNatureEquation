// 五元星陣的 GameModule。tier＝'l'|'m'|'h'（五／六／七角星）；唯一解由窮舉保證。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import { has } from '../../core/elements';
import type { Action, GameState } from './rules';
import { check, init, status, step } from './rules';
import { countSolutions, generate, rel, type Level, type Tier } from './generator';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  if (status(s) === 'won') return null;
  return { action: { type: 'hint' }, reason: '放好了一個位置（發亮的那個）。' };
}

/** 唯一解驗證：窮舉全部擺法，恰為 1；解本身滿足所有記號；資料結構完整 */
function verify(level: Level): VerifyResult {
  if (level.sol.some((id) => !has(id))) return { ok: false, reason: `未知元素：${level.sol.join(',')}` };
  if (level.sol.length !== level.n) return { ok: false, reason: '解長度不等於節點數' };
  if (level.labels.length !== level.edges.length) return { ok: false, reason: '記號數不等於線數' };
  if (!level.locked.some(Boolean)) return { ok: false, reason: '沒有固定節點' };
  for (let ei = 0; ei < level.edges.length; ei++) {
    const r = level.labels[ei];
    if (r && rel(level.sol[level.edges[ei].e[0]], level.sol[level.edges[ei].e[1]]) !== r)
      return { ok: false, reason: `第 ${ei + 1} 條線的記號與解不一致` };
  }
  const c = countSolutions(level.edges, level.labels, level.locked, level.sol);
  if (c !== 1) return { ok: false, reason: `解數應為 1，實為 ${c}` };
  const again = generate(level.tier, level.seed);
  if (JSON.stringify(again.sol) !== JSON.stringify(level.sol) || again.labels.join() !== level.labels.join())
    return { ok: false, reason: '同種子無法重現' };
  return { ok: true };
}

export const xingzhen: GameModule<Level, GameState, Action> = {
  key: 'xingzhen',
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
