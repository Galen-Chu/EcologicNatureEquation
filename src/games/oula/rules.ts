// 五元歐拉——純規則。選格子→點元素或等級填入（再點一次清除）；全填滿且無衝突即完成。
import type { Cell, Level } from './generator';

export interface GameState {
  level: Level;
  ent: Cell[];
  sel: number | null;
  hl: number | null;
  done: boolean;
}

export type Action =
  | { type: 'select'; cell: number }
  | { type: 'setE'; k: number }
  | { type: 'setL'; k: number }
  | { type: 'clear' }
  | { type: 'hint' };

export function init(level: Level): GameState {
  return {
    level,
    ent: level.giv.map((g) => ({ ...g })),
    sel: level.giv.findIndex((g) => g.e < 0 || g.l < 0),
    hl: null,
    done: false,
  };
}

/** 衝突格：同行列同元素／同等級，或同一組合出現兩次 */
export function badCells(s: GameState): Set<number> {
  const { n } = s.level;
  const { ent } = s;
  const bad = new Set<number>();
  for (let i = 0; i < n * n; i++)
    for (let j = i + 1; j < n * n; j++) {
      const a = ent[i];
      const b = ent[j];
      const same = Math.floor(i / n) === Math.floor(j / n) || i % n === j % n;
      if (
        (same && a.e >= 0 && a.e === b.e) ||
        (same && a.l >= 0 && a.l === b.l) ||
        (a.e >= 0 && a.l >= 0 && a.e === b.e && a.l === b.l)
      ) {
        bad.add(i);
        bad.add(j);
      }
    }
  return bad;
}

export function step(s: GameState, a: Action): GameState {
  const P: GameState = { ...s, ent: s.ent.map((x) => ({ ...x })) };
  switch (a.type) {
    case 'select': {
      P.hl = null;
      if (P.done) return s;
      P.sel = a.cell;
      return P;
    }
    case 'setE': {
      if (P.done || P.sel === null) return s;
      if (P.level.giv[P.sel].e >= 0) return s;
      if (a.k < 0 || a.k >= P.level.n) return s;
      P.ent[P.sel].e = P.ent[P.sel].e === a.k ? -1 : a.k;
      P.hl = null;
      return P;
    }
    case 'setL': {
      if (P.done || P.sel === null) return s;
      if (P.level.giv[P.sel].l >= 0) return s;
      if (a.k < 0 || a.k >= P.level.n) return s;
      P.ent[P.sel].l = P.ent[P.sel].l === a.k ? -1 : a.k;
      P.hl = null;
      return P;
    }
    case 'clear':
      return { ...init(s.level), sel: s.sel };
    case 'hint': {
      const i = s.ent.findIndex((x, k) => x.e !== s.level.sol[k].e || x.l !== s.level.sol[k].l);
      if (i < 0) return s;
      P.ent[i] = { ...s.level.sol[i] };
      P.sel = i;
      P.hl = i;
      return P;
    }
  }
}

export interface StatusInfo {
  ok: boolean;
  text: string;
}

export function check(s: GameState): StatusInfo | null {
  const bad = badCells(s).size;
  if (bad)
    return {
      ok: false,
      text: `有 ${bad} 格互相衝突（紅色）：同一行或同一列重複，或者同一種組合出現了兩次。`,
    };
  if (s.ent.every((x) => x.e >= 0 && x.l >= 0)) {
    s.done = true;
    return { ok: true, text: '方陣完成了！看看下面的數字。' };
  }
  return null;
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  return check(s)?.ok ? 'won' : 'playing';
}
