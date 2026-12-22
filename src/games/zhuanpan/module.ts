// 五元轉盤的 GameModule（docs/04 §3）。
import type { GameModule, Hint } from '../../core/game';
import type { Action, GameState, Level } from './rules';
import { init, status, step } from './rules';
import { GENERATOR_VERSION, generate, verify } from './generator';
import { solve } from './solver';

function hint(s: GameState): Hint<Action> | null {
  if (s.done) return null;
  const x = solve(s.level.n, s.cur);
  if (!x) return null;
  const i = x.findIndex((v) => v > 0);
  if (i < 0) return null;
  const rest = x.reduce((a, b) => a + b, 0) - 1;
  return {
    action: { type: 'press', i },
    reason:
      x[i] > 1
        ? `按了發亮的那格。這格還要再按 ${x[i] - 1} 次，全盤還要 ${rest + 1} 次。`
        : `按了發亮的那格。這格已經按夠了，全盤還要 ${rest + 1} 次。`,
  };
}

export const zhuanpan: GameModule<Level, GameState, Action> = {
  key: 'zhuanpan',
  generatorVersion: GENERATOR_VERSION,
  tiers: ['l', 'm', 'h'],
  generate,
  verify,
  init,
  step,
  status,
  hint,
};
