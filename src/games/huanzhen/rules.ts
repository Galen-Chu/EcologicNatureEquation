// 五元環陣——純規則。與星陣同款的放置互動：先點托盤元素再點節點。
import { ELEMENTS } from '../../core/elements';
import type { Level } from './generator';
import { productsOf } from './generator';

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

const sortC = (a: string[]): string[] =>
  [...a].sort((x, y) => ELEMENTS.findIndex((e) => e.id === x) - ELEMENTS.findIndex((e) => e.id === y));

export function init(level: Level): GameState {
  return {
    level,
    nodes: level.sol.map((v, i) => (level.locked[i] ? v : null)),
    tray: [...level.tray],
    sel: null,
    hl: null,
  };
}

function placeHintP(P: GameState): boolean {
  const i = P.nodes.findIndex((v, k) => !P.level.locked[k] && v !== P.level.sol[k]);
  if (i < 0) return false;
  if (P.nodes[i]) {
    const j = P.tray.findIndex((x) => !x);
    P.tray[j < 0 ? P.tray.length : j] = P.nodes[i];
    P.nodes[i] = null;
  }
  const j = P.tray.findIndex((x) => x === P.level.sol[i]);
  if (j < 0) {
    const k = P.nodes.findIndex(
      (v, q) => !P.level.locked[q] && v === P.level.sol[i] && P.level.sol[q] !== v,
    );
    P.nodes[k] = null;
    P.nodes[i] = P.level.sol[i];
  } else {
    P.nodes[i] = P.tray[j]!;
    P.tray[j] = null;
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
      if (i < 0 || i >= P.nodes.length || P.level.locked[i]) return s;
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
        if (!P.level.locked[i] && v) {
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
  if (s.nodes.some((v) => !v)) return null;
  const pr = productsOf(s.nodes, s.level.n);
  const dead = pr.filter((x) => x === 'dead').length;
  if (dead) return { ok: false, text: `有 ${dead} 組相鄰的元素沒有反應（打叉的地方）。` };
  const have = sortC(pr as string[]);
  const miss = [...s.level.target];
  const extra: string[] = [];
  have.forEach((x) => {
    const j = miss.indexOf(x);
    if (j >= 0) miss.splice(j, 1);
    else extra.push(x);
  });
  return extra.length
    ? { ok: false, text: `產物不對：多了${extra.map((x) => nameOf(x)).join('、')}，少了${miss.map((x) => nameOf(x)).join('、')}。` }
    : { ok: true, text: '陣心的元素全部到齊了！' };
}

const nameOf = (id: string): string => ELEMENTS.find((e) => e.id === id)?.name ?? id;

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  return check(s)?.ok ? 'won' : 'playing';
}
