// 五元拼地的 GameModule。tier＝'l'|'m'|'h'；構造保證可玩滿（回合數＝空格數）。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import { BASE_IDS, has } from '../../core/elements';
import type { Action, GameState } from './rules';
import { check, init, status, step } from './rules';
import { BR, botPlay, generate, type Level, type Tier } from './generator';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  if (status(s) === 'won') return null;
  return { action: { type: 'hint' }, reason: '建議一個位置（發亮的那格）。' };
}

/** 構造驗證：回合數＝空格數、地塊與訂單都是基本配方材料、星等門檻可計算 */
function verify(level: Level): VerifyResult {
  const { n, rock, pre, orders } = { l: { n: 4, rock: 0, pre: 1, orders: 2 }, m: { n: 5, rock: 2, pre: 2, orders: 3 }, h: { n: 6, rock: 4, pre: 3, orders: 3 } }[level.tier];
  if (level.n !== n) return { ok: false, reason: `n=${level.n} 不符難度` };
  const rocks = level.g.filter((x) => x === 'rock').length;
  const presets = level.g.filter((x) => x && x !== 'rock').length;
  if (rocks !== rock) return { ok: false, reason: `岩石數 ${rocks} 不符` };
  if (presets !== pre || level.preset.length !== pre) return { ok: false, reason: `預置數 ${presets} 不符` };
  const empties = level.g.filter((x) => !x).length;
  if (level.offers.length !== empties) return { ok: false, reason: '回合數不等於空格數' };
  for (const off of level.offers)
    for (const e of off) if (!BASE_IDS.includes(e)) return { ok: false, reason: `地塊 ${e} 不是基本元素` };
  if (level.orders.length !== orders) return { ok: false, reason: `訂單數不符` };
  for (const o of level.orders) {
    if (!has(o.e) || !BR.some((r) => r.result === o.e)) return { ok: false, reason: `訂單目標 ${o.e} 不是基本配方的產物` };
    if (o.c < 2 || o.c > 3) return { ok: false, reason: '訂單數量超出範圍' };
  }
  if (new Set(level.orders.map((o) => o.e)).size !== level.orders.length)
    return { ok: false, reason: '訂單目標重複' };
  const par = botPlay(level);
  if (!Number.isFinite(par)) return { ok: false, reason: '電腦分數異常' };
  const again = generate(level.tier, level.seed);
  if (JSON.stringify(again.g) !== JSON.stringify(level.g) || JSON.stringify(again.offers) !== JSON.stringify(level.offers))
    return { ok: false, reason: '同種子無法重現' };
  return { ok: true, par };
}

export const pindi: GameModule<Level, GameState, Action> = {
  key: 'pindi',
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
