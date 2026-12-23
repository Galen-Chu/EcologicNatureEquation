// 五元引水的 GameModule。tier＝'l'|'m'|'h'（4×4／5×5／6×6＋3 固定）；構造保證可解。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import type { Action, GameState } from './rules';
import { check, init, status, step } from './rules';
import { DIRB, flow, rot, generate, type Level, type Tier } from './generator';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  if (status(s) === 'won') return null;
  return { action: { type: 'hint' }, reason: '把發亮的那格轉到正確的方向了。' };
}

/** 構造驗證：解全通無漏、起始是解的旋轉、固定格與水源不動、結構與重現 */
function verify(level: Level): VerifyResult {
  const { n, sol, start, src, locks } = level;
  if (n !== { l: 4, m: 5, h: 6 }[level.tier]) return { ok: false, reason: `n=${n} 不符難度` };
  if (sol.length !== n * n || start.length !== n * n) return { ok: false, reason: '格子數不對' };
  const F = flow(n, sol, src);
  if (F.wet.size !== n * n) return { ok: false, reason: '解沒有連到每一格' };
  if (F.leaks) return { ok: false, reason: '解有漏水' };
  if (!DIRB.some((d) => sol[src] & d)) return { ok: false, reason: '水源沒有開口' };
  for (let i = 0; i < n * n; i++) {
    if (start[i] === sol[i]) continue;
    let ok = false;
    for (let k = 1; k < 4; k++) if (rot(sol[i], k) === start[i]) ok = true;
    if (!ok) return { ok: false, reason: `第 ${i + 1} 格不是解的旋轉` };
    if (locks.includes(i) || i === src) return { ok: false, reason: `第 ${i + 1} 格不該被轉動` };
  }
  if (locks.length !== { l: 0, m: 0, h: 3 }[level.tier]) return { ok: false, reason: '固定管數不符' };
  const again = generate(level.tier, level.seed);
  if (again.sol.join() !== level.sol.join() || again.start.join() !== level.start.join())
    return { ok: false, reason: '同種子無法重現' };
  return { ok: true };
}

export const yinshui: GameModule<Level, GameState, Action> = {
  key: 'yinshui',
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
