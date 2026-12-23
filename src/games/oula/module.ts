// 五元歐拉的 GameModule。tier＝'l'|'m'|'h'（3/4/5 見方）；唯一解由回溯計數保證（推理類紅線）。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import { has } from '../../core/elements';
import type { Action, GameState } from './rules';
import { check, init, status, step } from './rules';
import { eulerCount, generate, type Level, type Tier } from './generator';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  if (status(s) === 'won') return null;
  return { action: { type: 'hint' }, reason: '填好了一格（發亮的那格）。' };
}

/** 唯一解驗證：線索完成數恰為 1；解為合法歐拉方陣；結構完整 */
function verify(level: Level): VerifyResult {
  const { n, sol, syms, giv } = level;
  if (n !== { l: 3, m: 4, h: 5 }[level.tier]) return { ok: false, reason: `n=${n} 不符難度` };
  if (sol.length !== n * n || giv.length !== n * n) return { ok: false, reason: '格子數不對' };
  if (syms.length !== n || syms.some((x) => !has(x))) return { ok: false, reason: '元素符號不對' };
  if (sol.some((c) => c.e < 0 || c.e >= n || c.l < 0 || c.l >= n))
    return { ok: false, reason: '解的元素/等級越界' };
  for (let r = 0; r < n; r++) {
    const es = sol.slice(r * n, r * n + n).map((c) => c.e);
    const ls = sol.slice(r * n, r * n + n).map((c) => c.l);
    if (new Set(es).size !== n || new Set(ls).size !== n) return { ok: false, reason: `第 ${r + 1} 行重複` };
  }
  for (let c = 0; c < n; c++) {
    const es = sol.filter((_, i) => i % n === c).map((x) => x.e);
    const ls = sol.filter((_, i) => i % n === c).map((x) => x.l);
    if (new Set(es).size !== n || new Set(ls).size !== n) return { ok: false, reason: `第 ${c + 1} 列重複` };
  }
  if (new Set(sol.map((x) => x.e * n + x.l)).size !== n * n) return { ok: false, reason: '組合重複' };
  const c = eulerCount(n, giv);
  if (c !== 1) return { ok: false, reason: `完成數應為 1，實為 ${c}` };
  const again = generate(level.tier, level.seed);
  if (JSON.stringify(again.sol) !== JSON.stringify(level.sol) || JSON.stringify(again.giv) !== JSON.stringify(level.giv))
    return { ok: false, reason: '同種子無法重現' };
  return { ok: true };
}

export const oula: GameModule<Level, GameState, Action> = {
  key: 'oula',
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
