// 五元水路的 GameModule。tier＝'l'|'m'|'h'（5×5×4條／6×6×5條／7×7×7條）；構造保證可解。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import { has, react } from '../../core/elements';
import type { Action, GameState } from './rules';
import { check, init, status, step } from './rules';
import { BR, generate, nb4, type Level, type Tier } from './generator';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  if (status(s) === 'won') return null;
  return { action: { type: 'hint' }, reason: '畫好了一條正確的水路。' };
}

/** 構造驗證：切段鋪滿全盤（漢米頓覆蓋）、段內相鄰、端點配方＝目標、結構與重現 */
function verify(level: Level): VerifyResult {
  const { n, segs, eps, targets } = level;
  const k = { l: 4, m: 5, h: 7 }[level.tier];
  if (segs.length !== k) return { ok: false, reason: `水路數應為 ${k}` };
  const all = segs.flat();
  if (all.length !== n * n || new Set(all).size !== n * n) return { ok: false, reason: '切段沒有鋪滿全盤' };
  for (const sg of segs) {
    if (sg.length < 3) return { ok: false, reason: '有水路長度不足 3' };
    for (let i = 1; i < sg.length; i++)
      if (!nb4(n, sg[i - 1]).includes(sg[i])) return { ok: false, reason: '切段內行走不相鄰' };
  }
  if (eps.length !== 2 * k) return { ok: false, reason: '端點數不對' };
  const prods: string[] = [];
  for (let i = 0; i < k; i++) {
    const a = eps[2 * i];
    const b = eps[2 * i + 1];
    if (a.cell !== segs[i][0] || b.cell !== segs[i][segs[i].length - 1])
      return { ok: false, reason: `第 ${i + 1} 條端點位置不對` };
    if (!has(a.e) || !has(b.e)) return { ok: false, reason: '未知端點元素' };
    const r = react(a.e, b.e);
    if (!r) return { ok: false, reason: `第 ${i + 1} 條兩端沒有配方` };
    prods.push(r);
  }
  if ([...prods].sort().join(',') !== [...targets].sort().join(','))
    return { ok: false, reason: '產物不等於目標' };
  if (new Set(prods).size < Math.min(k - 1, 5)) return { ok: false, reason: '產物種類太少' };
  if (!BR.some((r) => r.a === eps[0].e || r.b === eps[0].e)) return { ok: false, reason: '端點不是基本材料' };
  const again = generate(level.tier, level.seed);
  if (JSON.stringify(again.segs) !== JSON.stringify(level.segs) || again.targets.join() !== level.targets.join())
    return { ok: false, reason: '同種子無法重現' };
  return { ok: true };
}

export const shuilu: GameModule<Level, GameState, Action> = {
  key: 'shuilu',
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
