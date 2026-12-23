// 五元合流的 GameModule。hint＝機器人貪心方向（與驗證同一策略，不會給錯誤資訊）。
import type { GameModule, Hint } from '../../core/game';
import type { Action, GameState, Level, Tier } from './rules';
import { init, status, step } from './rules';
import { GENERATOR_VERSION, generate, greedyPick, verify } from './robot';

const DIR_NAME = ['上', '下', '左', '右'];

function hint(s: GameState): Hint<Action> | null {
  if (status(s) !== 'playing') return null;
  const d = greedyPick(s);
  if (d === null) return null;
  return { action: { type: 'move', d }, reason: `往${DIR_NAME[d]}滑：機器人評估這步最好。` };
}

export const heliu: GameModule<Level, GameState, Action> = {
  key: 'heliu',
  generatorVersion: GENERATOR_VERSION,
  tiers: ['l', 'm', 'h'],
  generate: (tier: string, seed: string) => generate(tier as Tier, seed),
  verify,
  init,
  step,
  status,
  hint,
};
