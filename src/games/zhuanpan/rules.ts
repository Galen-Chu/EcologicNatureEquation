// 五元轉盤——純規則（規格 docs/games/18-zhuanpan.md）。
// 點一格，它和上下左右沿生態循環轉一步；全盤森林即過關。順序不影響結果（交換律）。

import { CYCLE } from '../../core/elements';

export type Tier = 'l' | 'm' | 'h';

export interface Level {
  n: number;
  /** 每格的元素在 CYCLE 中的索引（0..4） */
  start: number[];
  seed: string;
}

export interface GameState {
  level: Level;
  cur: number[];
  moves: number;
  hist: number[][];
  done: boolean;
}

export type Action = { type: 'press'; i: number } | { type: 'undo' } | { type: 'reset' };

/** 目標元素（本款遊戲設定，見規格「讓全盤變成森林」） */
export const GOAL_ID = 'forest';
export const GOAL: number = CYCLE.indexOf(GOAL_ID);

/** i 與上下左右（存在的話）——「十字五格」 */
export function affects(n: number, i: number): number[] {
  const r = Math.floor(i / n);
  const c = i % n;
  const o: number[] = [i];
  if (r > 0) o.push(i - n);
  if (r < n - 1) o.push(i + n);
  if (c > 0) o.push(i - 1);
  if (c < n - 1) o.push(i + 1);
  return o;
}

export function init(level: Level): GameState {
  return { level, cur: [...level.start], moves: 0, hist: [], done: false };
}

/** 純函式 step：不改動傳入的 state（docs/04 §1） */
export function step(s: GameState, a: Action): GameState {
  if (s.done && a.type !== 'reset') return s;
  if (a.type === 'undo') {
    if (!s.hist.length) return s;
    const hist = s.hist.slice(0, -1);
    const cur = s.hist[s.hist.length - 1];
    return { ...s, cur, hist, moves: Math.max(0, s.moves - 1) };
  }
  if (a.type === 'reset') {
    return { ...s, cur: [...s.level.start], moves: 0, hist: [], done: false };
  }
  const i = a.i;
  if (i < 0 || i >= s.level.n * s.level.n) return s;
  const cur = [...s.cur];
  for (const j of affects(s.level.n, i)) cur[j] = (cur[j] + 1) % 5;
  return { ...s, cur, hist: [...s.hist, s.cur], moves: s.moves + 1, done: cur.every((v) => v === GOAL) };
}

export function status(s: GameState): 'playing' | 'won' {
  return s.done ? 'won' : 'playing';
}

/** 套用「每格按幾次」向量（求解器與批次驗證用） */
export function applyPressVector(n: number, cur: number[], x: number[]): number[] {
  const out = [...cur];
  for (let i = 0; i < n * n; i++) {
    for (let q = 0; q < ((x[i] % 5) + 5) % 5; q++) {
      for (const j of affects(n, i)) out[j] = (out[j] + 1) % 5;
    }
  }
  return out;
}

export function isSolved(cur: number[]): boolean {
  return cur.every((v) => v === GOAL);
}
