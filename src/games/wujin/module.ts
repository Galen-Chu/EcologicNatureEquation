// 五元無盡的 GameModule。tier＝'l'|'m'|'h'；同一 seed 可重現同一題（題號）。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import { has } from '../../core/elements';
import type { Action, GameState } from './rules';
import { freshStats, init, status, step } from './rules';
import { make, type Level, type Tier } from './generator';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  if (s.done) return null;
  return { action: { type: 'hint' }, reason: s.level.hint };
}

/**
 * 每題結構驗證（原型「出題器檢查」的自動版）：
 * 3×3 非空格、元素都存在、選項數正確、選項兩兩相異、opts[0]＝第三列第三格（正解）、
 * order 是排列、seed 可重現。
 */
function verify(level: Level): VerifyResult {
  const need = level.tier === 'h' ? 5 : 4;
  if (level.rows.length !== 3 || level.rows.some((r) => r.length !== 3))
    return { ok: false, reason: '不是 3×3' };
  for (const row of level.rows)
    for (const c of row) {
      if (!c || !c.length) return { ok: false, reason: '有空格子' };
      if (c.some((id) => !has(id))) return { ok: false, reason: `未知元素：${c.join(',')}` };
    }
  if (level.opts.length !== need) return { ok: false, reason: `選項數應為 ${need}，實為 ${level.opts.length}` };
  const ks = level.opts.map((o) => [...o].sort().join(','));
  if (new Set(ks).size !== ks.length) return { ok: false, reason: '選項重複' };
  if (ks[0] !== [...level.ans].sort().join(',')) return { ok: false, reason: 'opts[0] 不等於答案' };
  if ([...level.ans].join() !== level.rows[2][2].join())
    return { ok: false, reason: '答案不等於第三列第三格' };
  if (level.order.length !== level.opts.length || new Set(level.order).size !== level.opts.length)
    return { ok: false, reason: '顯示順序不是排列' };
  const again = make(level.tier as Tier, level.seed);
  if (JSON.stringify(again.rows) !== JSON.stringify(level.rows) || again.order.join() !== level.order.join())
    return { ok: false, reason: '同種子無法重現' };
  return { ok: true };
}

export const wujin: GameModule<Level, GameState, Action> = {
  key: 'wujin',
  generatorVersion: GENERATOR_VERSION,
  tiers: ['l', 'm', 'h'],
  generate: (tier, seed) => make(tier as Tier, seed),
  verify,
  init: (level) => init(level, 'auto', freshStats(), 1),
  step,
  status,
  hint,
};
