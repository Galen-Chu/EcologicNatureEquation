// 五元平衡——純規則。與星陣同款放置互動；六條線（三行三列）成分各恰一次即過關。
import type { Level } from './generator';
import { LINES, lineInfo } from './generator';

export interface GameState {
  level: Level;
  nodes: (string | null)[];
  tray: (string | null)[];
  sel: number | null;
  hl: number | null;
}

export type Action =
  | { type: 'select'; tray: number }
  | { type: 'place'; node: number }
  | { type: 'clear' }
  | { type: 'hint' };

export function init(level: Level): GameState {
  return {
    level,
    nodes: level.sol.map((v, i) => (level.lock[i] ? v : null)),
    tray: [...level.tray],
    sel: null,
    hl: null,
  };
}

function placeHintP(P: GameState): boolean {
  const i = P.nodes.findIndex((v, k) => !P.level.lock[k] && v !== P.level.sol[k]);
  if (i < 0) return false;
  if (P.nodes[i]) {
    const j = P.tray.findIndex((x) => !x);
    P.tray[j < 0 ? P.tray.length : j] = P.nodes[i];
    P.nodes[i] = null;
  }
  const j = P.tray.findIndex((x) => x === P.level.sol[i]);
  if (j >= 0) {
    P.nodes[i] = P.tray[j]!;
    P.tray[j] = null;
  } else {
    const k = P.nodes.findIndex(
      (v, q) => !P.level.lock[q] && q !== i && v === P.level.sol[i],
    );
    P.nodes[k] = null;
    P.nodes[i] = P.level.sol[i];
  }
  P.sel = null;
  P.hl = i;
  return true;
}

export function step(s: GameState, a: Action): GameState {
  const P: GameState = { ...s, nodes: [...s.nodes], tray: [...s.tray] };
  switch (a.type) {
    case 'select': {
      P.hl = null;
      P.sel = P.sel === a.tray ? null : a.tray;
      return P;
    }
    case 'place': {
      P.hl = null;
      const i = a.node;
      if (i < 0 || i >= 9 || P.level.lock[i]) return s;
      if (P.sel !== null) {
        const old = P.nodes[i];
        P.nodes[i] = P.tray[P.sel];
        P.tray[P.sel] = old;
        P.sel = old !== null ? P.sel : null;
        return P;
      }
      if (P.nodes[i]) {
        const j = P.tray.findIndex((x) => !x);
        P.tray[j < 0 ? P.tray.length : j] = P.nodes[i];
        P.nodes[i] = null;
      }
      return P;
    }
    case 'clear': {
      P.nodes.forEach((v, i) => {
        if (!P.level.lock[i] && v) {
          const j = P.tray.findIndex((x) => !x);
          P.tray[j < 0 ? P.tray.length : j] = v;
          P.nodes[i] = null;
        }
      });
      P.sel = null;
      return P;
    }
    case 'hint': {
      const ok = placeHintP(P);
      return ok ? P : s;
    }
  }
}

export interface StatusInfo {
  ok: boolean;
  text: string;
}

export function check(s: GameState): StatusInfo | null {
  const g = s.nodes;
  const res = LINES.map((l) => lineInfo(l.map((i) => g[i])));
  if (res.every((x) => x.full)) return { ok: true, text: '六條線全部平衡了！' };
  const over = res.filter((x) => x.over).length;
  if (over) return { ok: false, text: `有 ${over} 條線的成分重複了（紅框）。` };
  if (s.level.lock.every((l, i) => l || g[i]))
    return { ok: false, text: '格子都填滿了，但還有線沒有平衡。' };
  return null;
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  return check(s)?.ok ? 'won' : 'playing';
}
