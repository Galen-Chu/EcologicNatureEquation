// 五元引水——純規則。點擊順轉、右鍵逆轉；全部格有水且無漏水即過關。
import { DIRB, flow, rot, type Level } from './generator';

export interface GameState {
  level: Level;
  cur: number[];
  turns: number;
  /** 提示剛轉正的格子 */
  hl: number;
}

export type Action =
  | { type: 'turn'; i: number; k: number }
  | { type: 'hint' }
  | { type: 'reset' };

export function init(level: Level): GameState {
  return { level, cur: [...level.start], turns: 0, hl: -1 };
}

/** 葉節點（單連接）＝農田 */
export const isField = (s: GameState, i: number): boolean =>
  i !== s.level.src && DIRB.filter((d) => s.level.sol[i] & d).length === 1;

export function step(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'turn': {
      const { i, k } = a;
      if (i < 0 || i >= s.level.n * s.level.n || i === s.level.src || s.level.locks.includes(i)) return s;
      const cur = [...s.cur];
      cur[i] = rot(cur[i], k);
      return { ...s, cur, turns: s.turns + 1, hl: -1 };
    }
    case 'hint': {
      const i = s.cur.findIndex((v, k) => v !== s.level.sol[k]);
      if (i < 0) return s;
      const cur = [...s.cur];
      cur[i] = s.level.sol[i];
      return { ...s, cur, turns: s.turns + 1, hl: i };
    }
    case 'reset':
      return { ...s, cur: [...s.level.start], turns: 0, hl: -1 };
  }
}

export interface CheckInfo {
  ok: boolean;
  text: string;
}

export function check(s: GameState): CheckInfo | null {
  const F = flow(s.level.n, s.cur, s.level.src);
  if (F.wet.size === s.level.n * s.level.n && !F.leaks)
    return { ok: true, text: `水路全部接通，每塊農田都長成森林了！轉了 ${s.turns} 次。` };
  return null;
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  return check(s)?.ok ? 'won' : 'playing';
}
