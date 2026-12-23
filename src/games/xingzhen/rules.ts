// 五元星陣——純規則。先點托盤元素再點節點放置；全部記號成立即過關。
import { rel, type Level } from './generator';

export interface GameState {
  level: Level;
  nodes: (string | null)[];
  tray: (string | null)[];
  sel: number | null;
  /** 提示剛放好的節點（發亮） */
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
    const k = P.nodes.findIndex((v, q) => !P.level.locked[q] && v === P.level.sol[i] && P.level.sol[q] !== v);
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

/** step 的純度由呼叫端保證：內部先淺拷貝再改 */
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

/** null＝還沒放滿；否則全記號檢查 */
export function check(s: GameState): StatusInfo | null {
  if (s.nodes.some((v) => !v)) return null;
  const bad = s.level.edges.filter(
    ({ e }, ei) => s.level.labels[ei] && rel(s.nodes[e[0]]!, s.nodes[e[1]]!) !== s.level.labels[ei],
  ).length;
  return bad
    ? { ok: false, text: `還有 ${bad} 個記號不成立（紅色的那幾個）。` }
    : { ok: true, text: '法陣平衡了！' };
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  const c = check(s);
  return c?.ok ? 'won' : 'playing';
}
