// 五元推石——求解器與生成器（自原型 CORE 移植；純邏輯、無 DOM，可在 Worker 跑）。
// 元素代碼 1..N（0=空）；BFS 以「推動」為單位，玩家位置正規化為可達區最小格。
import { ELEMENTS, RECIPES, composition } from '../../core/elements';
import { rngFromSeed } from '../../core/rng';

export const CODE: Record<string, number> = {};
ELEMENTS.forEach((e, i) => (CODE[e.id] = i + 1));
export const ID = (c: number) => ELEMENTS[c - 1]!.id;

const RX = new Int8Array(32 * 32);
for (const r of RECIPES) {
  const x = CODE[r.a]!;
  const y = CODE[r.b]!;
  if (!RX[x * 32 + y]) {
    RX[x * 32 + y] = CODE[r.result]!;
    RX[y * 32 + x] = CODE[r.result]!;
  }
}
export const reactCode = (a: number, b: number) => RX[a * 32 + b];
export const compIds = (id: string) => composition(id);

/** 每個結果的第一條配方（[a, b]，配方檔順序）——配方樹顯示用 */
const FIRST_IDS = new Map<string, [string, string]>();
for (const r of RECIPES) if (!FIRST_IDS.has(r.result)) FIRST_IDS.set(r.result, [r.a, r.b]);
export const FIRST_RECIPE = (id: string) => FIRST_IDS.get(id)!;

export const DIR: [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export interface Level {
  W: number;
  H: number;
  wall: Uint8Array;
  target: string;
  tc: number;
  blk: Int8Array;
  p: number;
  goal: number;
  par: number;
  seed: string;
}

function reach(L: { W: number; H: number; wall: Uint8Array }, blk: Int8Array, p: number): { seen: Uint8Array; mn: number } {
  const { W, H, wall } = L;
  const seen = new Uint8Array(W * H);
  const st = [p];
  seen[p] = 1;
  let mn = p;
  while (st.length) {
    const x = st.pop()!;
    if (x < mn) mn = x;
    for (const [dr, dc] of DIR) {
      const y = x + dr * W + dc;
      if (!seen[y] && !wall[y] && !blk[y]) {
        seen[y] = 1;
        st.push(y);
      }
    }
  }
  return { seen, mn };
}

function keyOf(blk: Int8Array, mn: number): string {
  let k = `${mn}|`;
  for (let i = 0; i < blk.length; i++) if (blk[i]) k += `${i}:${blk[i]},`;
  return k;
}

interface Node {
  blk: Int8Array;
  p: number;
  par: number;
  act: [number, number] | null;
  d: number;
}

export interface SearchResult {
  found: number;
  nodes: Node[];
  capped?: boolean;
}

/** BFS 推動搜尋；onState 可回 true 提早停止 */
export function search(
  L: { W: number; H: number; wall: Uint8Array },
  blk0: Int8Array,
  p0: number,
  cap: number,
  onState: (blk: Int8Array, depth: number) => boolean,
): SearchResult {
  const { W } = L;
  const r0 = reach(L, blk0, p0);
  const nodes: Node[] = [{ blk: blk0, p: p0, par: -1, act: null, d: 0 }];
  const seen = new Set([keyOf(blk0, r0.mn)]);
  if (onState(blk0, 0)) return { found: 0, nodes };
  for (let qi = 0; qi < nodes.length; qi++) {
    const nd = nodes[qi]!;
    const { seen: rs } = reach(L, nd.blk, nd.p);
    for (let b = 0; b < nd.blk.length; b++) {
      if (!nd.blk[b]) continue;
      for (let di = 0; di < 4; di++) {
        const [dr, dc] = DIR[di]!;
        const s = dr * W + dc;
        const from = b - s;
        const to = b + s;
        if (!rs[from] || L.wall[to]) continue;
        let nb: Int8Array;
        if (nd.blk[to]) {
          const r = reactCode(nd.blk[b]!, nd.blk[to]);
          if (!r) continue;
          nb = nd.blk.slice();
          nb[to] = r;
          nb[b] = 0;
        } else {
          nb = nd.blk.slice();
          nb[to] = nd.blk[b]!;
          nb[b] = 0;
        }
        const k = keyOf(nb, reach(L, nb, b).mn);
        if (seen.has(k)) continue;
        seen.add(k);
        nodes.push({ blk: nb, p: b, par: qi, act: [b, di], d: nd.d + 1 });
        if (onState(nb, nd.d + 1)) return { found: nodes.length - 1, nodes };
        if (nodes.length >= cap) return { found: -1, nodes, capped: true };
      }
    }
  }
  return { found: -1, nodes };
}

export interface HintResult {
  act?: [number, number];
  left?: number;
  err?: 'cap' | 'dead';
}

export function hintFor(L: Level, blk: Int8Array, p: number, cap: number): HintResult {
  const res = search(L, blk, p, cap, (b) => b[L.goal] === L.tc);
  if (res.found < 0) return { err: res.capped ? 'cap' : 'dead' };
  let i = res.found;
  while (res.nodes[i]!.par > 0) i = res.nodes[i]!.par;
  return { act: res.nodes[i]!.act!, left: res.nodes[res.found]!.d - 1 };
}

// ---------- 生成 ----------
const T1 = ['cloud', 'rainbow', 'mud', 'mountain', 'flower', 'desert', 'island', 'mushroom', 'river', 'fire'];
const T2 = ['thunder', 'snow', 'garden', 'ash', 'oasis', 'butterfly'];
const SPEC: Record<string, { n: number; walls: [number, number]; targets: string[]; decoy: number; min: number }> = {
  l: { n: 5, walls: [1, 2], targets: T1, decoy: 1, min: 4 },
  m: { n: 6, walls: [2, 4], targets: T2, decoy: 1, min: 6 },
  h: { n: 7, walls: [6, 9], targets: [...T2, 'sprout'], decoy: 2, min: 8 },
};

export function generate(tier: string, seed: string): Level | null {
  const R = rngFromSeed(seed);
  const sp = SPEC[tier]!;
  const W = sp.n + 2;
  const H = W;
  for (let tries = 0; tries < 80; tries++) {
    const wall = new Uint8Array(W * H);
    for (let r = 0; r < H; r++)
      for (let c = 0; c < W; c++) if (!r || !c || r === H - 1 || c === W - 1) wall[r * W + c] = 1;
    const inner: number[] = [];
    for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) inner.push(r * W + c);
    const free = R.shuf(inner);
    const nw = R.int(sp.walls[0], sp.walls[1]);
    for (let i = 0; i < nw; i++) wall[free.pop()!] = 1;
    const target = R.pick(sp.targets);
    const pieces = [...compIds(target)];
    for (let i = 0; i < sp.decoy; i++) pieces.push(R.pick(['sun', 'rain', 'forest', 'earth', 'sea']));
    const blk = new Int8Array(W * H);
    const spots = free.filter((i) => {
      const r = Math.floor(i / W);
      const c = i % W;
      return r > 1 && r < H - 2 && c > 1 && c < W - 2;
    });
    if (spots.length < pieces.length + 1) continue;
    pieces.forEach((id, k) => (blk[spots[k]!] = CODE[id]!));
    const p = free.find((i) => !blk[i])!;
    const L = { W, H, wall, target, tc: CODE[target]! };
    const best = new Int16Array(W * H).fill(-1);
    let goal = -1;
    let bd = -1;
    search(L, blk, p, tier === 'h' ? 20000 : 30000, (b, d) => {
      for (let i = 0; i < b.length; i++)
        if (b[i] === L.tc && best[i] < 0) {
          best[i] = d;
          if (d >= sp.min) {
            goal = i;
            bd = d;
            return true;
          }
        }
      return false;
    });
    if (goal < 0) continue;
    return { ...L, blk, p, goal, par: bd, seed };
  }
  return null;
}

/** 驗證：從開局能把目標送到目標格（BFS 重搜） */
export function verify(level: Level): { ok: boolean; reason?: string; par?: number } {
  const res = search(level, level.blk, level.p, 60000, (b) => b[level.goal] === level.tc);
  if (res.found < 0) return { ok: false, reason: '開局搜尋不到送達目標格的推法' };
  return { ok: true, par: level.par };
}

/** 生成（含派生重試——單一種子 80 次建構可能全失敗，原型以換種子處理） */
export function generateRetry(tier: string, seed: string): Level | null {
  const num = Number.parseInt(seed, 36) >>> 0;
  for (let k = 0; k < 10; k++) {
    const lv = generate(tier, ((num + Math.imul(k + 1, 0x9e3779b1)) >>> 0).toString(36));
    if (lv) return lv;
  }
  return null;
}

/** 玩家從 p 走到 target 的方向序列（避開牆與石；不可達回 null） */
export function walkDirs(L: { W: number; H: number; wall: Uint8Array }, blk: Int8Array, p: number, target: number): number[] | null {
  const { W, H, wall } = L;
  const prev = new Int32Array(W * H).fill(-1);
  const q = [p];
  prev[p] = p;
  for (let k = 0; k < q.length; k++) {
    const x = q[k]!;
    if (x === target) break;
    for (let di = 0; di < 4; di++) {
      const [dr, dc] = DIR[di]!;
      const y = x + dr * W + dc;
      if (prev[y]! < 0 && !wall[y] && !blk[y]) {
        prev[y] = x;
        q.push(y);
      }
    }
  }
  if (prev[target]! < 0) return null;
  const path: number[] = [];
  for (let x = target; x !== p; x = prev[x]!) path.unshift(x);
  return path.map((y, i) => {
    const x = i ? path[i - 1]! : p;
    const d = y - x;
    return d === -W ? 0 : d === W ? 1 : d === -1 ? 2 : 3;
  });
}
