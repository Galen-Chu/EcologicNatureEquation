// 五元尋火的 GameModule。hint＝邏輯求解器的下一步（只依玩家已翻開的線索，不偷看答案）。
import type { GameModule, Hint } from '../../core/game';
import type { Action, GameState, Level, Tier } from './rules';
import { init, status, step } from './rules';
import { GENERATOR_VERSION, generate, verify } from './generator';
import { deduce } from './solver';

function hint(s: GameState): Hint<Action> | null {
  if (s.done) return null;
  // 只從玩家已翻開的格與「插對的旗」推理（原型行為）
  const s2 = [...s.st];
  s.flags.forEach((f, i) => {
    if (f && s.level.fire[i]) s2[i] = 2;
  });
  const d = deduce(s.level, s2);
  if (!d) {
    const g = s.st.findIndex((v, i) => !s.level.fire[i] && v !== 1);
    if (g < 0) return null;
    return { action: { type: 'reveal', i: g }, reason: '純邏輯暫時推不動了，幫你翻開一格。' };
  }
  return {
    action: d.fire ? { type: 'flag', i: d.cell } : { type: 'reveal', i: d.cell },
    reason: d.src.length
      ? `依據${d.src.length > 1 ? '兩格黑框線索放在一起' : '黑框那格的線索'}：發亮的那格一定${d.fire ? '是火種' : '安全'}。`
      : '火種數量已全部定位：剩下的都安全。',
  };
}

export const xunhuo: GameModule<Level, GameState, Action> = {
  key: 'xunhuo',
  generatorVersion: GENERATOR_VERSION,
  tiers: ['l', 'm', 'h'],
  generate: (tier, seed) => generate(tier as Tier, seed),
  verify,
  init,
  step,
  status,
  hint,
};
