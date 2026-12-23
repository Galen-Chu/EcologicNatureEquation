// 五元獻祭的 GameModule。tier＝'l'|'m'|'h'；構造保證可解（提示組合必在庫存內）。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import { BASE_IDS, composition, has } from '../../core/elements';
import type { Action, GameState } from './rules';
import { check, init, status, step } from './rules';
import { generate, sameTally, tally, type Level, type Tier } from './generator';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  if (status(s) === 'won') return null;
  return { action: { type: 'hint' }, reason: '給出這一場的祭品組合。' };
}

/** 構造驗證：每場計畫拆解＝目標成分、庫存涵蓋全部計畫、目標規格與結構正確 */
function verify(level: Level): VerifyResult {
  const BASE = BASE_IDS;
  const k = { l: 2, m: 3, h: 3 }[level.tier];
  const sizes = { l: [3, 4], m: [3, 4], h: [4, 4] }[level.tier];
  if (level.targets.length !== k) return { ok: false, reason: `儀式數應為 ${k}` };
  if (level.plans.length !== k) return { ok: false, reason: '計畫數不等於儀式數' };
  for (let i = 0; i < k; i++) {
    const T = level.targets[i];
    if (!has(T) || BASE.includes(T)) return { ok: false, reason: `目標 ${T} 不是合成元素` };
    const cl = composition(T).length;
    if (cl < sizes[0] || cl > sizes[1]) return { ok: false, reason: `目標 ${T} 成分數 ${cl} 超出規格` };
    if (!sameTally(tally(level.plans[i]), tally([T])))
      return { ok: false, reason: `第 ${i + 1} 場計畫拆解不等於目標成分` };
  }
  // 庫存足以走完所有儀式（依提示計畫）
  const need: Record<string, number> = {};
  for (const p of level.plans) for (const id of p) need[id] = (need[id] ?? 0) + 1;
  for (const [id, c] of Object.entries(need)) {
    if ((level.inv[id] ?? 0) < c) return { ok: false, reason: `庫存不足：${id}` };
    if (!has(id)) return { ok: false, reason: `未知祭品：${id}` };
  }
  const decoys = Object.entries(level.inv).reduce((a, [, c]) => a + c, 0) - level.plans.flat().length;
  if (decoys !== { l: 1, m: 2, h: 3 }[level.tier]) return { ok: false, reason: `誘答祭品數 ${decoys} 不符` };
  if (level.slack !== (level.tier === 'l' ? 1 : 0)) return { ok: false, reason: '空位數不符' };
  const again = generate(level.tier, level.seed);
  if (JSON.stringify(again.targets) !== JSON.stringify(level.targets) || JSON.stringify(again.plans) !== JSON.stringify(level.plans))
    return { ok: false, reason: '同種子無法重現' };
  return { ok: true };
}

export const xianji: GameModule<Level, GameState, Action> = {
  key: 'xianji',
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
