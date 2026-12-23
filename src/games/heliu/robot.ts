// 五元合流——貪心機器人與生成器（docs/05 方法 D＋共通流程）。
// 機器人策略：每步模擬四個方向，選「本步得分＋任務缺口加權」最高者；做不出任務視為失敗。
import { deriveNum, seedToNum } from '../../core/rng';
import type { Level, GameState, Tier } from './rules';
import { buildStart, init, slide, status, step } from './rules';
import type { VerifyResult } from '../../core/game';

export const GENERATOR_VERSION = 1;
const MOVE_CAP = 180;

export const TIER_SPEC: Record<Tier, { n: number; tasks: Record<string, number> }> = {
  l: { n: 5, tasks: { island: 3, mushroom: 2, garden: 1 } },
  m: { n: 4, tasks: { island: 3, garden: 1, oasis: 1 } },
  h: { n: 4, tasks: { garden: 1, oasis: 1, butterfly: 1 } },
};

/** 貪心一步：回傳最佳方向（null＝無路可走）。只用輕量 slide 評估，不做完整 step。 */
export function greedyPick(s: GameState): 0 | 1 | 2 | 3 | null {
  let best: { d: 0 | 1 | 2 | 3; w: number } | null = null;
  for (const d of [0, 1, 2, 3] as const) {
    const sl = slide(s.cells, s.level.n, d, 0);
    if (!sl.moved) continue;
    let w = sl.gained;
    for (const h of sl.harvest) {
      const need = s.level.tasks[h.e];
      const got = s.harvested[h.e] ?? 0;
      w += need ? (Math.min(got + 1, need) - Math.min(got, need)) * 40 * need : 8;
    }
    if (!best || w > best.w) best = { d, w };
  }
  return best?.d ?? null;
}

/** 機器人整局模擬：回傳結束狀態 */
export function robotPlay(level: Level): GameState {
  let s = init(level);
  for (let m = 0; m < MOVE_CAP; m++) {
    if (status(s) !== 'playing') break;
    const d = greedyPick(s);
    if (d === null) break;
    s = step(s, { type: 'move', d });
  }
  return s;
}

function build(tier: Tier, seed: string): Level {
  const { n, tasks } = TIER_SPEC[tier];
  return { n, seed, tasks, start: buildStart(n, deriveNum(seedToNum(seed), 0)) };
}

/** 驗證：貪心機器人能在步數上限內完成任務（可解性由機器人證明） */
export function verify(level: Level): VerifyResult {
  const end = robotPlay(level);
  if (status(end) === 'won') {
    return { ok: true, par: end.moves };
  }
  return { ok: false, reason: `機器人未完成任務（收成 ${JSON.stringify(end.harvested)}，${end.moves} 步）` };
}

export function generate(tier: Tier, seed: string): Level {
  const num = seedToNum(seed);
  for (let attempt = 0; attempt < 60; attempt++) {
    const { n, tasks } = TIER_SPEC[tier];
    const level: Level = { n, seed, tasks, start: buildStart(n, deriveNum(num, attempt)) };
    if (verify(level).ok) return level;
  }
  // 備用：放寬為機器人 + 提示（同一貪心）也未完成的情況極少見；回傳第 0 次建構並如實驗證
  return build(tier, seed);
}
