// 五元水路——純規則。拖曳畫線：從端點出發、可退回、畫過他人水路會截斷它；
// 全盤填滿且產物恰好湊齊即過關。
import { el } from '../../core/elements';
import type { Level } from './generator';
import { nb4, react } from './generator';

export interface Path {
  cells: number[];
}

export interface GameState {
  level: Level;
  paths: Path[];
  /** 畫面拖曳中的路徑索引（純規則層記錄，pointer up 後清除） */
  drawing: number | null;
}

export type Action =
  | { type: 'begin'; cell: number }
  | { type: 'extend'; cell: number }
  | { type: 'end' }
  | { type: 'hint' }
  | { type: 'clear' };

export function init(level: Level): GameState {
  return { level, paths: [], drawing: null };
}

const epIndexOf = (s: GameState, cell: number): number =>
  s.level.eps.findIndex((x) => x.cell === cell);

const ownerOf = (s: GameState, i: number): number => s.paths.findIndex((p) => p.cells.includes(i));

const isDone = (s: GameState, p: Path): boolean =>
  p.cells.length > 1 && epIndexOf(s, p.cells[p.cells.length - 1]) >= 0 && p.cells[p.cells.length - 1] !== p.cells[0];

const prodOf = (s: GameState, p: Path): string | null => {
  const a = s.level.eps[epIndexOf(s, p.cells[0])]!.e;
  const b = s.level.eps[epIndexOf(s, p.cells[p.cells.length - 1])]!.e;
  return react(a, b);
};

export interface StatusInfo {
  have: (string | null)[];
  need: string[];
  extra: string[];
  full: boolean;
}

export function statusOf(s: GameState): StatusInfo {
  const have = s.paths.filter((p) => isDone(s, p)).map((p) => prodOf(s, p));
  const need = [...s.level.targets];
  const extra: string[] = [];
  have.forEach((x) => {
    if (x === null) return;
    const j = need.indexOf(x);
    if (j >= 0) need.splice(j, 1);
    else extra.push(x);
  });
  const full =
    s.paths.filter((p) => isDone(s, p)).reduce((a, p) => a + p.cells.length, 0) === s.level.n * s.level.n;
  return { have, need, extra, full };
}

export function step(s: GameState, a: Action): GameState {
  const P: GameState = { ...s, paths: s.paths.map((p) => ({ cells: [...p.cells] })) };
  switch (a.type) {
    case 'begin': {
      const i = a.cell;
      if (i < 0 || i >= s.level.n * s.level.n) return s;
      if (epIndexOf(P, i) >= 0) {
        const o = ownerOf(P, i);
        if (o >= 0) P.paths.splice(o, 1);
        P.paths.push({ cells: [i] });
        P.drawing = P.paths.length - 1;
        return P;
      }
      const o = ownerOf(P, i);
      if (o < 0) return s;
      const p = P.paths[o];
      p.cells = p.cells.slice(0, p.cells.indexOf(i) + 1);
      P.drawing = o;
      return P;
    }
    case 'extend': {
      if (P.drawing === null) return s;
      const i = a.cell;
      if (i < 0 || i >= P.level.n * P.level.n) return s;
      const p = P.paths[P.drawing];
      if (!p) return s;
      const last = p.cells[p.cells.length - 1];
      if (i === last) return s;
      const j = p.cells.indexOf(i);
      if (j >= 0) {
        p.cells = p.cells.slice(0, j + 1);
        return P;
      }
      if (isDone(P, p) || !nb4(P.level.n, last).includes(i)) return s;
      if (epIndexOf(P, i) >= 0) {
        if (ownerOf(P, i) >= 0) return s;
        p.cells.push(i);
        return P;
      }
      const o = ownerOf(P, i);
      if (o >= 0) {
        // 截斷被畫過去的路
        const q = P.paths[o];
        const qj = q.cells.indexOf(i);
        q.cells = q.cells.slice(0, qj);
        if (q.cells.length < 1) P.paths.splice(o, 1);
        if (o < P.drawing!) P.drawing = P.drawing! - 1;
      }
      p.cells.push(i);
      return P;
    }
    case 'end': {
      if (P.drawing === null) return s;
      const p = P.paths[P.drawing];
      P.drawing = null;
      if (p && p.cells.length < 2) {
        const idx = P.paths.indexOf(p);
        if (idx >= 0) P.paths.splice(idx, 1);
      }
      return P;
    }
    case 'hint': {
      const seg = P.level.segs.find(
        (sg) =>
          !P.paths.some(
            (p) =>
              isDone(P, p) &&
              p.cells.length === sg.length &&
              (p.cells.every((c, k) => c === sg[k]) || p.cells.every((c, k) => c === sg[sg.length - 1 - k])),
          ),
      );
      if (!seg) return s;
      for (const c of seg) {
        const o = ownerOf(P, c);
        if (o >= 0) P.paths.splice(o, 1);
      }
      P.paths.push({ cells: [...seg] });
      P.drawing = null;
      return P;
    }
    case 'clear':
      return { ...P, paths: [], drawing: null };
  }
}

export interface CheckInfo {
  ok: boolean;
  text: string;
}

export function check(s: GameState): CheckInfo | null {
  const S = statusOf(s);
  const bad = s.paths.filter((p) => isDone(s, p)).filter((p) => !prodOf(s, p)).length;
  if (S.full && !bad && !S.extra.length && !S.need.length)
    return { ok: true, text: '水路全部接通，所有元素都合成好了！' };
  if (bad) return { ok: false, text: `有 ${bad} 條水路兩端沒有配方（紅色 ✕）。` };
  if (S.extra.length) return { ok: false, text: `合成出了用不到的${S.extra.map((x) => nameOf(x)).join('、')}。` };
  if (!S.need.length && !S.full) return { ok: false, text: '產物都湊齊了，但還有格子沒有水路經過。' };
  return null;
}

const nameOf = (id: string): string => el(id).name;

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  return check(s)?.ok ? 'won' : 'playing';
}

export { isDone, prodOf };
