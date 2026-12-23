// 五元村落的 GameModule。tier＝'l'|'m'|'h'（3戶2類/4戶3類/5戶3類）；唯一解由回溯計數保證。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import type { Action, GameState } from './rules';
import { check, init, status, step } from './rules';
import { count, generate, holds, valsOk, type Level, type Tier } from './generator';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  if (status(s) === 'won') return null;
  return { action: { type: 'hint' }, reason: '幫你填了一格（發亮的那格）。' };
}

/** 唯一解驗證：解數恰 1；每條線索在答案上為真；結構完整 */
function verify(level: Level): VerifyResult {
  const { k, C } = { l: { k: 3, C: 2 }, m: { k: 4, C: 3 }, h: { k: 5, C: 3 } }[level.tier];
  if (level.k !== k || level.C !== C) return { ok: false, reason: '戶數或類別數不符' };
  if (!valsOk(level)) return { ok: false, reason: '值清單結構錯誤' };
  for (let c = 0; c < level.C; c++) {
    if (level.sol[c].length !== level.k || new Set(level.sol[c]).size !== level.k)
      return { ok: false, reason: `第 ${c + 1} 類答案不是排列` };
  }
  const pos = level.sol;
  for (let i = 0; i < level.clues.length; i++)
    if (!holds(level.clues[i], pos)) return { ok: false, reason: `第 ${i + 1} 條線索在答案上不成立` };
  if (level.clues.length < 1) return { ok: false, reason: '沒有線索' };
  const c2 = count(level.k, level.C, level.clues);
  if (c2 !== 1) return { ok: false, reason: `解數應為 1，實為 ${c2}` };
  // 最小性抽檢：任一條線索拿掉應不再唯一（原型生成時已保證，這裡驗證一條）
  const removed = level.clues.slice(0, -1);
  if (level.clues.length > 1 && count(level.k, level.C, removed) === 1)
    return { ok: false, reason: '有多餘線索' };
  const again = generate(level.tier, level.seed);
  if (JSON.stringify(again.sol) !== JSON.stringify(level.sol) || JSON.stringify(again.clues) !== JSON.stringify(level.clues))
    return { ok: false, reason: '同種子無法重現' };
  return { ok: true };
}

export const cunluo: GameModule<Level, GameState, Action> = {
  key: 'cunluo',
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
