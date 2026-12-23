// 五元環陣的 GameModule。tier＝'l'|'m'|'h'（4/5/6 格）；多解題，構造保證可解。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import { has, react } from '../../core/elements';
import type { Action, GameState } from './rules';
import { check, init, status, step } from './rules';
import { generate, productsOf, type Level, type Tier } from './generator';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  if (status(s) === 'won') return null;
  return { action: { type: 'hint' }, reason: '放好了一個位置（發亮的那個）。' };
}

/** 構造驗證：解本身的產物＝陣心要求、無死對、多樣性條件、結構與重現 */
function verify(level: Level): VerifyResult {
  if (level.sol.some((id) => !has(id))) return { ok: false, reason: `未知元素：${level.sol.join(',')}` };
  if (level.sol.length !== level.n) return { ok: false, reason: '解長度不等於環大小' };
  const prods = level.sol.map((v, i) => react(v, level.sol[(i + 1) % level.n]));
  if (prods.some((p) => !p)) return { ok: false, reason: '解有相鄰元素無反應' };
  if ([...prods].sort().join(',') !== [...level.target].sort().join(','))
    return { ok: false, reason: '解的產物不等於陣心要求' };
  if (new Set(prods).size < Math.min(4, level.n - 1)) return { ok: false, reason: '產物種類太少' };
  if (new Set(level.sol).size < 3) return { ok: false, reason: '元素種類太少' };
  const lockCount = level.locked.filter(Boolean).length;
  if (level.tier === 'h' ? lockCount !== 0 : lockCount !== 1)
    return { ok: false, reason: `固定節點數不符（${lockCount}）` };
  if (level.tray.length + lockCount !== level.n) return { ok: false, reason: '托盤數量不對' };
  const again = generate(level.tier, level.seed);
  if (JSON.stringify(again.sol) !== JSON.stringify(level.sol) || again.target.join() !== level.target.join())
    return { ok: false, reason: '同種子無法重現' };
  return { ok: true };
}

export const huanzhen: GameModule<Level, GameState, Action> = {
  key: 'huanzhen',
  generatorVersion: GENERATOR_VERSION,
  tiers: ['l', 'm', 'h'],
  generate: (tier, seed) => generate(tier as Tier, seed),
  verify,
  init,
  step,
  status,
  hint,
};

export { check, productsOf };
