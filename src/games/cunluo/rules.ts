// 五元村落——純規則。點格開選單填值（同列值不重複）；全部格與答案一致即過關。
import type { Level } from './generator';

export interface GameState {
  level: Level;
  /** ent[cat][house]＝值索引（-1 空） */
  ent: number[][];
  /** 劃掉的線索 */
  off: Set<number>;
  /** 檢查後標紅的格子 `c,x` */
  wrong: Set<string>;
  /** 提示剛填的格子 `c,x` */
  hl: string;
}

export type Action =
  | { type: 'set'; c: number; x: number; v: number }
  | { type: 'toggleClue'; i: number }
  | { type: 'check' }
  | { type: 'hint' }
  | { type: 'clear' };

export const CATN = ['守護元素', '特產', '作息'];

export function init(level: Level): GameState {
  return {
    level,
    ent: [...Array(level.C)].map(() => Array(level.k).fill(-1)),
    off: new Set(),
    wrong: new Set(),
    hl: '',
  };
}

export function isSolved(s: GameState): boolean {
  return s.ent.every((row, c) => row.every((v, x) => v >= 0 && s.level.sol[c][v] === x));
}

export function step(s: GameState, a: Action): GameState {
  const P: GameState = { ...s, ent: s.ent.map((r) => [...r]), off: new Set(s.off), wrong: new Set(s.wrong) };
  switch (a.type) {
    case 'set': {
      const { c, x, v } = a;
      if (c < 0 || c >= s.level.C || x < 0 || x >= s.level.k || v < -1 || v >= s.level.k) return s;
      if (v >= 0) {
        const j = P.ent[c].indexOf(v);
        if (j >= 0) P.ent[c][j] = -1; // 同列值不重複：搬移
      }
      P.ent[c][x] = v;
      P.wrong = new Set();
      P.hl = '';
      return P;
    }
    case 'toggleClue': {
      if (a.i < 0 || a.i >= s.level.clues.length) return s;
      if (P.off.has(a.i)) P.off.delete(a.i);
      else P.off.add(a.i);
      return P;
    }
    case 'check': {
      P.wrong = new Set();
      s.ent.forEach((row, c) =>
        row.forEach((v, x) => {
          if (v >= 0 && s.level.sol[c][v] !== x) P.wrong.add(`${c},${x}`);
        }),
      );
      return P;
    }
    case 'hint': {
      for (let c = 0; c < s.level.C; c++)
        for (let x = 0; x < s.level.k; x++) {
          const v = s.ent[c][x];
          if (v < 0 || s.level.sol[c][v] !== x) {
            const want = s.level.sol[c].indexOf(x);
            const j = P.ent[c].indexOf(want);
            if (j >= 0) P.ent[c][j] = -1;
            P.ent[c][x] = want;
            P.hl = `${c},${x}`;
            P.wrong = new Set();
            return P;
          }
        }
      return s;
    }
    case 'clear':
      return { ...P, ent: P.ent.map((r) => r.map(() => -1)), wrong: new Set(), hl: '' };
  }
}

export interface CheckInfo {
  ok: boolean;
  text: string;
}

export function check(s: GameState): CheckInfo | null {
  if (isSolved(s)) return { ok: true, text: '全村的組合都對了！' };
  return null;
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  return isSolved(s) ? 'won' : 'playing';
}
