// 五元導流——純規則。從左下太陽出發，每步走到相鄰且為循環下一個元素的格子；
// 抵達陣心且經過所有符文即過關。點走過的格子可退回。
import { cycleNext, el } from '../../core/elements';
import { adjacent, type Level } from './generator';

export interface GameState {
  level: Level;
  path: number[];
  /** 一次��錯誤訊息（下一次 check 消化掉） */
  note: string | null;
}

export type Action =
  | { type: 'move'; cell: number }
  | { type: 'hint' }
  | { type: 'clear' };

const N = (id: string): string => el(id).name;
const nextOf = (id: string): string => cycleNext(id);

export function init(level: Level): GameState {
  return { level, path: [level.start], note: null };
}

export function step(s: GameState, a: Action): GameState {
  const P: GameState = { ...s, path: [...s.path] };
  switch (a.type) {
    case 'move': {
      const i = a.cell;
      if (i < 0 || i >= s.level.n * s.level.n) return s;
      const last = P.path[P.path.length - 1];
      const k = P.path.indexOf(i);
      if (k >= 0) {
        P.path = P.path.slice(0, k + 1);
        P.note = null;
        return P;
      }
      if (!adjacent(i, last, P.level.n)) {
        P.note = '只能走到上下左右相鄰的格子。';
        return P;
      }
      if (P.level.grid[i] !== nextOf(P.level.grid[last])) {
        P.note = `${N(P.level.grid[last])}的下一步要接${N(nextOf(P.level.grid[last]))}，不能接${N(P.level.grid[i])}。`;
        return P;
      }
      if (last === P.level.goal) {
        P.note = '已經到陣心了。';
        return P;
      }
      P.path.push(i);
      P.note = null;
      return P;
    }
    case 'hint': {
      let k = 0;
      while (k < P.path.length && P.path[k] === P.level.sol[k]) k++;
      if (k < P.path.length) {
        P.path = P.path.slice(0, k);
        P.note = null;
        return P;
      }
      if (k < P.level.sol.length) {
        P.path.push(P.level.sol[k]);
        return P;
      }
      return s;
    }
    case 'clear':
      return { ...P, path: [P.level.start], note: null };
  }
}

export interface StatusInfo {
  ok: boolean;
  text: string;
}

export function check(s: GameState): StatusInfo | null {
  if (s.note) {
    const t = s.note;
    s.note = null; // 原型行為：錯誤訊息顯示一次即消化
    return { ok: false, text: t };
  }
  const last = s.path[s.path.length - 1];
  if (last !== s.level.goal) return null;
  const miss = s.level.runes.filter((i) => !s.path.includes(i)).length;
  return miss
    ? { ok: false, text: `抵達陣心了，但還有 ${miss} 個符文沒經過。退回去換條路試試。` }
    : { ok: true, text: '能量流進陣心了！' };
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  return check(s)?.ok ? 'won' : 'playing';
}

/** 側欄現況行（原型 below 文案） */
export function progressText(s: GameState): string {
  const last = s.level.grid[s.path[s.path.length - 1]];
  const got = s.level.runes.filter((i) => s.path.includes(i)).length;
  return `已走 ${s.path.length} 格・符文 ${got} / ${s.level.runes.length}・現在在${N(last)}，下一步要接${N(nextOf(last))}`;
}
