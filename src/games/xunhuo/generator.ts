// 五元尋火——生成器（自原型移植）：隨機火種與元素 → 從低數字安全格開局 →
// 邏輯求解器推理到底，卡住就補開一格線索；12 次嘗試取線索最少者（≤2 提早收）。
import { rngFromSeed } from '../../core/rng';
import type { VerifyResult } from '../../core/game';
import type { Level, Tier } from './rules';
import { area } from './rules';
import { runSolver } from './solver';

export const GENERATOR_VERSION = 1;

const SPEC: Record<Tier, { n: number; fires: number; els: string[] }> = {
  l: { n: 6, fires: 6, els: ['forest', 'rain', 'sea'] },
  m: { n: 8, fires: 11, els: ['forest', 'rain', 'sea', 'sun'] },
  h: { n: 9, fires: 15, els: ['forest', 'rain', 'sea', 'sun', 'earth'] },
};

export function generate(tier: Tier, seed: string): Level {
  const R = rngFromSeed(seed);
  const { n, fires, els } = SPEC[tier];
  let best: Level | null = null;
  for (let tries = 0; tries < 12; tries++) {
    const fire = Array<boolean>(n * n).fill(false);
    for (const i of R.shuf([...Array(n * n).keys()]).slice(0, fires)) fire[i] = true;
    const el = [...Array(n * n)].map(() => R.pick(els));
    const num = el.map((e, i) => area(n, e, i).filter((j) => fire[j]).length);
    const B: Level = { n, fire, el, num, total: fires, giv: [], seed };
    const safe = [...Array(n * n).keys()].filter((i) => !fire[i]);
    const start = R.shuf(safe).sort((a, b) => num[a] - num[b])[0];
    const giv = [start];
    let st = Array<number>(n * n).fill(0);
    st[start] = 1;
    st = runSolver(B, st);
    while (safe.some((i) => st[i] !== 1)) {
      const rest = R.shuf(safe.filter((i) => st[i] !== 1));
      const g = rest[0];
      giv.push(g);
      st[g] = 1;
      st = runSolver(B, st);
    }
    const cand: Level = { ...B, giv, seed };
    if (!best || giv.length < best.giv.length) best = cand;
    if (giv.length <= 2) break;
  }
  return best!;
}

/** 驗證：從開局線索出發，純邏輯可解到底（不需猜） */
export function verify(level: Level): VerifyResult {
  const st = Array<number>(level.n * level.n).fill(0);
  for (const g of level.giv) st[g] = 1;
  runSolver(level, st);
  const solved = st.every((v, i) => level.fire[i] || v === 1);
  if (!solved) return { ok: false, reason: '從開局線索推不出全部安全格' };
  const wrong = st.some((v, i) => v === 2 && !level.fire[i]);
  if (wrong) return { ok: false, reason: '求解器把安全格推成火種' };
  return { ok: true, par: level.giv.length };
}
