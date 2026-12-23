// 五元尋火——純規則（規格 docs/games/13-xunhuo.md；演算法自原型移植）。
// 翻開安全格；每格元素用「自己的感應範圍」顯示範圍內火種數；翻到火種＝失誤（撲滅留盤）。
// 感應範圍一律讀 data/rules.json 的 sensing_shapes（不硬寫）。
import { SENSING } from '../../core/elements';

export type Tier = 'l' | 'm' | 'h';

export interface Level {
  n: number;
  fire: boolean[];
  el: string[];
  num: number[];
  total: number;
  /** 開局翻開的線索格 */
  giv: number[];
  seed: string;
}

/** 格 i 的感應範圍（元素 el[i]） */
export function area(n: number, e: string, i: number): number[] {
  const r = Math.floor(i / n);
  const c = i % n;
  const o: number[] = [];
  const shape = SENSING[e];
  if (!shape) throw new Error(`元素 ${e} 沒有感應範圍定義`);
  if (shape.offsets === 'row_and_column') {
    for (let k = 0; k < n; k++) {
      if (k !== c) o.push(r * n + k);
      if (k !== r) o.push(k * n + c);
    }
    return o;
  }
  for (const [dr, dc] of shape.offsets) {
    const y = r + dr;
    const x = c + dc;
    if (y >= 0 && y < n && x >= 0 && x < n) o.push(y * n + x);
  }
  return o;
}

export interface GameState {
  level: Level;
  /** 0 未翻、1 翻開（安全）、2 翻到的火種 */
  st: number[];
  flags: boolean[];
  miss: number;
  helps: number;
  done: boolean;
}

export type Action =
  | { type: 'reveal'; i: number }
  | { type: 'flag'; i: number }
  | { type: 'reset' };

export function init(level: Level): GameState {
  const st = Array<number>(level.n * level.n).fill(0);
  for (const g of level.giv) st[g] = 1;
  const s: GameState = { level, st, flags: Array<boolean>(level.n * level.n).fill(false), miss: 0, helps: 0, done: false };
  openZeros(s, [...level.giv]);
  return s;
}

/** 0 的感應範圍全安全：自動展開 */
export function openZeros(s: GameState, queue: number[]): void {
  while (queue.length) {
    const i = queue.pop()!;
    if (s.level.num[i] !== 0) continue;
    for (const j of area(s.level.n, s.level.el[i], i)) {
      if (s.st[j] === 0 && !s.flags[j] && !s.level.fire[j]) {
        s.st[j] = 1;
        queue.push(j);
      }
    }
  }
}

function checkWin(s: GameState): void {
  if (s.st.every((v, i) => s.level.fire[i] || v === 1)) s.done = true;
}

export function step(s: GameState, a: Action): GameState {
  if (a.type === 'reset') return init(s.level);
  if (s.done) return s;
  const i = a.i;
  if (i < 0 || i >= s.level.n * s.level.n) return s;
  if (a.type === 'flag') {
    if (s.st[i] !== 0) return s;
    const flags = [...s.flags];
    flags[i] = !flags[i];
    return { ...s, flags };
  }
  // reveal
  if (s.st[i] !== 0 || s.flags[i]) return s;
  if (s.level.fire[i]) {
    const st = [...s.st];
    st[i] = 2;
    return { ...s, st, miss: s.miss + 1 };
  }
  const st = [...s.st];
  st[i] = 1;
  const next = { ...s, st };
  openZeros(next, [i]);
  checkWin(next);
  return next;
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  return s.done ? 'won' : 'playing';
}

export function firesLeft(s: GameState): number {
  const known = s.st.filter((v) => v === 2).length + s.flags.filter(Boolean).length;
  return s.level.total - known;
}
