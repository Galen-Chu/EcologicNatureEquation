// 五元合成的 GameModule。tier＝關卡代號（'0'..'5'、'sandbox'）。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import { el } from '../../core/elements';
import type { Action, GameState, Level } from './rules';
import { generate, init, status, step } from './rules';
import { solve } from './solver';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  if (s.done || s.level.target === null) return null;
  const path = solve(s.inv, s.level.target);
  if (!path || !path.length) return null;
  const first = path[0];
  return {
    action: { type: 'pick', id: first.a },
    reason: `先做 ${el(first.a).name}＋${el(first.b).name}＝${el(first.result).name}${path.length > 1 ? `，還要 ${path.length} 步` : '，就完成了'}。`,
  };
}

function verify(level: Level): VerifyResult {
  if (level.inv === null) {
    // 自由實驗：圖鑑可全開（由配方表推導）——交給 spec.test 的 reachableFromBase 檢查
    return { ok: true };
  }
  const path = solve(level.inv, level.target!);
  if (!path) return { ok: false, reason: `關卡「${level.name}」從起始背包做不出目標` };
  return { ok: true, par: path.length };
}

export const hecheng: GameModule<Level, GameState, Action> = {
  key: 'hecheng',
  generatorVersion: GENERATOR_VERSION,
  tiers: ['0', '1', '2', '3', '4', '5', 'sandbox'],
  generate: (tier) => generate(tier),
  verify,
  init,
  step,
  status,
  hint,
};
