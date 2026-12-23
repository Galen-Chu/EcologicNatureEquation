// 五元合流——純規則（規格 docs/games/14-heliu.md；演算法自 tools/heliu_core.js 移植）。
// 2048 式滑動：整盤一起滑，有配方的相撞就合成（每元素每次只合一次）；
// 末端元素出現即收成（消失）得分＝成分×10；合成得分＝成分數。
import { BASE_IDS, composition, isTerminal, react } from '../../core/elements';

export type Tier = 'l' | 'm' | 'h';

export interface Cell {
  id: number;
  e: string;
}

export interface Snapshot {
  cells: (Cell | null)[];
  next: string;
  randA: number;
  nid: number;
  score: number;
  harvested: Record<string, number>;
}

export interface Level {
  n: number;
  seed: string;
  tasks: Record<string, number>;
  start: Snapshot;
}

export interface GameState {
  level: Level;
  cells: (Cell | null)[];
  next: string;
  randA: number;
  nid: number;
  score: number;
  moves: number;
  harvested: Record<string, number>;
  hist: Snapshot[];
  undosLeft: number;
}

export type Action = { type: 'move'; d: 0 | 1 | 2 | 3 } | { type: 'undo' } | { type: 'reset' };

export const DIRS: [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
]; // 上 下 左 右

/** mulberry32 單步（狀態外顯，可序列化、可重現） */
function rngStep(a: number): { v: number; a: number } {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { v: ((t ^ (t >>> 14)) >>> 0) / 4294967296, a };
}

export function value(id: string): number {
  return composition(id).length;
}

export function snapshot(s: GameState): Snapshot {
  return {
    cells: s.cells.map((c) => (c ? { id: c.id, e: c.e } : null)),
    next: s.next,
    randA: s.randA,
    nid: s.nid,
    score: s.score,
    harvested: { ...s.harvested },
  };
}

export interface SlideResult {
  moved: boolean;
  cells: ({ id: number; e: string; m?: boolean; newId?: number } | null)[];
  gained: number;
  harvest: { i: number; e: string }[];
  merges: { e: string; a: string; b: string }[];
}

function lines(n: number, d: number): number[][] {
  const [dr, dc] = DIRS[d];
  const out: number[][] = [];
  for (let k = 0; k < n; k++) {
    const L: number[] = [];
    for (let s = 0; s < n; s++) {
      const r = dr ? (dr < 0 ? s : n - 1 - s) : k;
      const c = dr ? k : dc < 0 ? s : n - 1 - s;
      L.push(r * n + c);
    }
    out.push(L);
  }
  return out;
}

/** 滑動（不含出生）；純函式 */
export function slide(cells: (Cell | null)[], n: number, d: number, nidStart: number): SlideResult {
  const work = cells.map((c) => (c ? { id: c.id, e: c.e } : null));
  let nid = nidStart;
  let moved = false;
  let gained = 0;
  const harvest: { i: number; e: string }[] = [];
  const merges: { e: string; a: string; b: string }[] = [];
  for (const L of lines(n, d)) {
    const tiles = L.map((i) => work[i]).filter(Boolean) as { id: number; e: string }[];
    const res: ({ id: number; e: string; m?: boolean; newId?: number } | null)[] = [];
    for (const t of tiles) {
      const last = res[res.length - 1];
      const r = last && !last.m ? react(last.e, t.e) : null;
      if (r && last) {
        const before = last.e;
        last.newId = nid++;
        last.e = r;
        last.m = true;
        gained += value(r);
        merges.push({ e: r, a: before, b: t.e });
      } else {
        res.push({ ...t });
      }
    }
    L.forEach((i, k) => {
      const t = res[k];
      const before = work[i];
      if (t && (!before || before.id !== t.id)) moved = true;
      work[i] = t ?? null;
    });
    if (tiles.length !== res.filter(Boolean).length) moved = true;
  }
  work.forEach((c, i) => {
    if (c && isTerminal(c.e)) {
      harvest.push({ i, e: c.e });
      gained += value(c.e) * 10;
    }
  });
  return { moved, cells: work, gained, harvest, merges };
}

function spawnFrom(snap: Snapshot): { spawned: number; snap: Snapshot } {
  const s: Snapshot = {
    cells: snap.cells.map((c) => (c ? { ...c } : null)),
    next: snap.next,
    randA: snap.randA,
    nid: snap.nid,
    score: snap.score,
    harvested: { ...snap.harvested },
  };
  const empty = s.cells.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  if (!empty.length) return { spawned: -1, snap: s };
  let r1 = rngStep(s.randA);
  const i = empty[Math.floor(r1.v * empty.length)];
  s.cells[i] = { id: s.nid++, e: s.next };
  let r2 = rngStep(r1.a);
  s.next = BASE_IDS[Math.floor(r2.v * BASE_IDS.length)];
  s.randA = r2.a;
  return { spawned: i, snap: s };
}

export function init(level: Level): GameState {
  return {
    level,
    cells: level.start.cells.map((c) => (c ? { id: c.id, e: c.e } : null)),
    next: level.start.next,
    randA: level.start.randA,
    nid: level.start.nid,
    score: 0,
    moves: 0,
    harvested: {},
    hist: [],
    undosLeft: 3,
  };
}

/** 建立初始盤（生成器用）：next → 出生兩個基本元素 */
export function buildStart(n: number, seedNum: number): Snapshot {
  const r0 = rngStep(seedNum);
  let snap: Snapshot = {
    cells: Array<Cell | null>(n * n).fill(null),
    next: BASE_IDS[Math.floor(r0.v * BASE_IDS.length)],
    randA: r0.a,
    nid: 1,
    score: 0,
    harvested: {},
  };
  snap = spawnFrom(snap).snap;
  snap = spawnFrom(snap).snap;
  return snap;
}

export function step(s: GameState, a: Action): GameState {
  if (a.type === 'undo') {
    if (!s.hist.length || s.undosLeft <= 0) return s;
    const hist = s.hist.slice(0, -1);
    const back = s.hist[s.hist.length - 1];
    return {
      ...s,
      cells: back.cells.map((c) => (c ? { ...c } : null)),
      next: back.next,
      randA: back.randA,
      nid: back.nid,
      score: back.score,
      harvested: { ...back.harvested },
      hist,
      undosLeft: s.undosLeft - 1,
    };
  }
  if (a.type === 'reset') return init(s.level);
  const sl = slide(s.cells, s.level.n, a.d, s.nid);
  if (!sl.moved) return s;
  let cells = sl.cells.map((c) => (c ? { id: c.newId ?? c.id, e: c.e } : null));
  const harvested = { ...s.harvested };
  for (const h of sl.harvest) {
    harvested[h.e] = (harvested[h.e] ?? 0) + 1;
    cells[h.i] = null;
  }
  const withSpawn = spawnFrom({
    cells,
    next: s.next,
    randA: s.randA,
    nid: sl.cells.reduce((m, c) => Math.max(m, c?.newId ?? c?.id ?? 0), s.nid),
    score: s.score + sl.gained,
    harvested,
  });
  return {
    ...s,
    cells: withSpawn.snap.cells,
    next: withSpawn.snap.next,
    randA: withSpawn.snap.randA,
    nid: withSpawn.snap.nid,
    score: s.score + sl.gained,
    moves: s.moves + 1,
    harvested,
    hist: [...s.hist, snapshot(s)],
  };
}

export function canMove(cells: (Cell | null)[], n: number): boolean {
  for (let d = 0; d < 4; d++) if (slide(cells, n, d, 0).moved) return true;
  return false;
}

export function tasksDone(s: GameState): boolean {
  return Object.entries(s.level.tasks).every(([e, need]) => (s.harvested[e] ?? 0) >= need);
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  if (tasksDone(s)) return 'won';
  if (!canMove(s.cells, s.level.n)) return 'stuck';
  return 'playing';
}
