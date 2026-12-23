// 五元平衡的 GameModule。tier＝'l'|'m'|'h'；唯一解由回溯計數保證（推理類紅線）。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import { has } from '../../core/elements';
import type { Action, GameState } from './rules';
import { check, init, status, step } from './rules';
import { LINES, countFill, generate, lineInfo, type Level, type Tier } from './generator';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  if (status(s) === 'won') return null;
  return { action: { type: 'hint' }, reason: '填好了一格（發亮的那格）。' };
}

/** 唯一解驗證：托盤填空格的完成數恰為 1；解本身六線平衡；結構完整 */
function verify(level: Level): VerifyResult {
  if (level.sol.length !== 9 || level.sol.some((id) => !has(id)))
    return { ok: false, reason: '解結構錯誤' };
  if (!level.lock.some(Boolean)) return { ok: false, reason: '沒有固定格' };
  const res = LINES.map((l) => lineInfo(l.map((i) => level.sol[i])));
  if (!res.every((x) => x.full)) return { ok: false, reason: '解本身不滿足六線平衡' };
  if (level.tray.length !== level.sol.filter((_, i) => !level.lock[i]).length + level.spare)
    return { ok: false, reason: '托盤數量不對' };
  if (level.spare !== { l: 0, m: 2, h: 3 }[level.tier]) return { ok: false, reason: `干擾品數 ${level.spare} 不符` };
  const grid = level.sol.map((v, i) => (level.lock[i] ? v : null));
  const c = countFill(grid, level.tray);
  if (c !== 1) return { ok: false, reason: `完成數應為 1，實為 ${c}` };
  const again = generate(level.tier, level.seed);
  if (JSON.stringify(again.sol) !== JSON.stringify(level.sol) || again.lock.join() !== level.lock.join())
    return { ok: false, reason: '同種子無法重現' };
  return { ok: true };
}

export const pingheng: GameModule<Level, GameState, Action> = {
  key: 'pingheng',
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
