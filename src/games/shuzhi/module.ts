// 五元數織的 GameModule。hint：先修正錯誤格，否則給「目前純邏輯推得出」的格（原型行為）。
import type { GameModule, Hint } from '../../core/game';
import type { NonoLevel, Tier } from './generator';
import { GENERATOR_VERSION, generate, verify } from './generator';
import { single, solveGrid } from './solver';

export interface NonoState {
  level: NonoLevel;
  /** >0＝顏色索引；<0＝標空白；0＝未填 */
  cur: number[];
  tool: number;
  hist: number[][];
  done: boolean;
  helps: number;
}

export type NonoAction =
  | { type: 'paint'; i: number; val: number }
  | { type: 'undo' }
  | { type: 'clear' }
  | { type: 'tool'; v: number }
  | { type: 'reveal'; i: number; v: number };

export function init(level: NonoLevel): NonoState {
  const cur = Array<number>(level.n * level.n).fill(0);
  for (const [i, v] of level.giv) cur[i] = v;
  return { level, cur, tool: 1, hist: [], done: false, helps: 0 };
}

export function wrongCells(s: NonoState): number[] {
  return s.cur
    .map((v, i) => ((v > 0 && v !== s.level.sol[i]) || (v < 0 && s.level.sol[i]! > 0) ? i : -1))
    .filter((i) => i >= 0);
}

export function checkDone(s: NonoState): boolean {
  return s.level.sol.every((v, i) => (v ? s.cur[i] === v : s.cur[i] <= 0));
}

export function step(s: NonoState, a: NonoAction): NonoState {
  switch (a.type) {
    case 'paint': {
      if (s.done || s.level.giv.has(a.i)) return s;
      const cur = [...s.cur];
      cur[a.i] = a.val;
      const next = { ...s, cur };
      return { ...next, done: checkDone(next) };
    }
    case 'tool':
      return { ...s, tool: a.v };
    case 'undo': {
      if (!s.hist.length) return s;
      const hist = s.hist.slice(0, -1);
      const cur = [...s.hist[s.hist.length - 1]];
      return { ...s, cur, hist, done: checkDone({ ...s, cur }) };
    }
    case 'clear': {
      const cur = Array<number>(s.level.n * s.level.n).fill(0);
      for (const [i, v] of s.level.giv) cur[i] = v;
      return { ...s, cur, hist: [...s.hist, s.cur], done: false };
    }
    case 'reveal': {
      const cur = [...s.cur];
      cur[a.i] = a.v;
      const next = { ...s, cur, helps: s.helps + 1 };
      return { ...next, done: checkDone(next) };
    }
  }
}

export function status(s: NonoState): 'playing' | 'won' | 'stuck' {
  return s.done ? 'won' : 'playing';
}

function hint(s: NonoState): Hint<NonoAction> | null {
  if (s.done) return null;
  const wrong = wrongCells(s);
  if (wrong.length) {
    const i = wrong[0]!;
    return { action: { type: 'reveal', i, v: s.level.sol[i]! || -1 }, reason: '修正了一格填錯的地方（發亮的那格）。' };
  }
  const giv = new Map(s.level.giv);
  s.cur.forEach((v, i) => {
    if (v > 0) giv.set(i, v);
    else if (v < 0) giv.set(i, 0);
  });
  const full = (1 << (s.level.used.length + 1)) - 1;
  const m = solveGrid(s.level.n, s.level.rows, s.level.cols, full, giv);
  const cand = m
    ? [...s.cur.keys()].filter((i) => s.cur[i] === 0 && s.level.sol[i]! > 0 && single(m[i]!))
    : [];
  const pool = cand.length ? cand : [...s.cur.keys()].filter((i) => s.cur[i] === 0 && s.level.sol[i]! > 0);
  if (!pool.length) return { action: { type: 'reveal', i: -1, v: 0 }, reason: '有色的格子都填好了，剩下的全部是空白。' };
  const i = pool[0]!;
  return {
    action: { type: 'reveal', i, v: s.level.sol[i]! },
    reason: cand.length ? '填了一格目前就能推出來的格子（發亮的那格），想想看為什麼。' : '填了一格（發亮的那格）。',
  };
}

export const shuzhi: GameModule<NonoLevel, NonoState, NonoAction> = {
  key: 'shuzhi',
  generatorVersion: GENERATOR_VERSION,
  tiers: ['l', 'm', 'h'],
  generate: (tier, seed) => generate(tier as Tier, seed),
  verify,
  init,
  step,
  status,
  hint,
};
