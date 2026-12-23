// 五元翻牌的 GameModule。tier＝'l'|'m'|'h'（12/16/20 張）；構造保證可配完（偷看＝提示）。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import { BASE_IDS, has } from '../../core/elements';
import type { Action, GameState } from './rules';
import { check, init, status, step } from './rules';
import { LEAF, canPair, generate, type Level, type Tier } from './generator';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  if (status(s) !== 'playing') return null;
  return { action: { type: 'peek' }, reason: '偷看一眼：所有牌亮一秒（用了拿不到三顆星）。' };
}

/** 構造驗證：牌數＝2×組數＋枯葉、材料多重集＝訂單配方拆解、開局可配 */
function verify(level: Level): VerifyResult {
  const { pairs, lv2, dec } = { l: { pairs: 5, lv2: 0, dec: 2 }, m: { pairs: 7, lv2: 0, dec: 2 }, h: { pairs: 9, lv2: 3, dec: 2 } }[level.tier];
  if (level.chosen.length !== pairs) return { ok: false, reason: `配對數應為 ${pairs}` };
  const lv2Actual = level.chosen.filter(
    (r) => !(BASE_IDS.includes(r.a) && BASE_IDS.includes(r.b)),
  ).length;
  if (lv2Actual !== lv2) return { ok: false, reason: `二階配方數 ${lv2Actual} 不符（應 ${lv2}）` };
  if (level.cards.filter((x) => x === LEAF).length !== dec) return { ok: false, reason: '枯葉數不符' };
  if (level.cards.length !== pairs * 2 + dec) return { ok: false, reason: '牌數不符' };
  const mat = level.cards.filter((x) => x !== LEAF).sort().join(',');
  const want = level.chosen.flatMap((r) => [r.a, r.b]).sort().join(',');
  if (mat !== want) return { ok: false, reason: '材料牌不等於訂單拆解' };
  for (const r of level.chosen) {
    if (!has(r.a) || !has(r.b) || !has(r.result)) return { ok: false, reason: '未知元素' };
  }
  if (level.need.join() !== level.chosen.map((r) => r.result).join())
    return { ok: false, reason: '訂單與配方不符' };
  if (!canPair(level.cards.filter((x) => x !== LEAF), level.need))
    return { ok: false, reason: '開局就無法配對' };
  const again = generate(level.tier, level.seed);
  if (again.cards.join() !== level.cards.join() || again.need.join() !== level.need.join())
    return { ok: false, reason: '同種子無法重現' };
  return { ok: true };
}

export const fanpai: GameModule<Level, GameState, Action> = {
  key: 'fanpai',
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
