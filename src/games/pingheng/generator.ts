// 五元平衡——出題器（自原型移植）。可用元素＝成分不含重複基本元素者（5 基本＋8 二元＋雷雪花園）。
// 啟動時窮舉所有平衡 3×3（行、列各恰含五種基本成分一次）→ 取一 → 選線索與干擾 → 回溯計數確認唯一。
import { BASE_IDS, ELEMENTS, composition } from '../../core/elements';
import { makeRng, seedToNum } from '../../core/rng';

export type Tier = 'l' | 'm' | 'h';

const CYC = BASE_IDS; // 五種基本元素（計數與指示的順序）

/** 可用元素：拆成基本成分後沒有重複者 */
export const ITEMS: string[] = ELEMENTS.map((e) => e.id).filter(
  (id) => new Set(composition(id)).size === composition(id).length,
);

export const LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
];

export interface LineInfo {
  c: Record<string, number>;
  over: boolean;
  full: boolean;
}

export function lineInfo(cells: (string | null)[]): LineInfo {
  const c: Record<string, number> = {};
  cells.forEach((id) => id && composition(id).forEach((b) => (c[b] = (c[b] ?? 0) + 1)));
  const over = CYC.some((b) => (c[b] ?? 0) > 1);
  const full = cells.every(Boolean) && CYC.every((b) => (c[b] ?? 0) === 1);
  return { c, over, full };
}

function partialOk(g: (string | null)[]): boolean {
  return LINES.every((l) => {
    const x = lineInfo(l.map((i) => g[i]));
    return !x.over && (l.some((i) => !g[i]) || x.full);
  });
}

/** 所有平衡方陣（懶窮舉，只算一次） */
let _sols: string[][] | null = null;
export function allSolutions(): string[][] {
  if (_sols) return _sols;
  const out: string[][] = [];
  const g: (string | null)[] = Array(9).fill(null);
  (function go(i: number): void {
    if (i === 9) {
      out.push([...g] as string[]);
      return;
    }
    for (const it of ITEMS) {
      g[i] = it;
      if (partialOk(g)) go(i + 1);
      g[i] = null;
    }
  })(0);
  _sols = out;
  return out;
}

/** 用托盤多重集填滿空格的完成數（limit 提早截止） */
export function countFill(g: (string | null)[], tray: string[], limit = 2): number {
  const empty = g.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  const cnt: Record<string, number> = {};
  tray.forEach((x) => (cnt[x] = (cnt[x] ?? 0) + 1));
  let n = 0;
  const w = [...g];
  (function go(k: number): void {
    if (n >= limit) return;
    if (k === empty.length) {
      n++;
      return;
    }
    const i = empty[k];
    for (const it of Object.keys(cnt)) {
      if (!cnt[it]) continue;
      cnt[it]--;
      w[i] = it;
      if (partialOk(w)) go(k + 1);
      w[i] = null;
      cnt[it]++;
    }
  })(0);
  return n;
}

export interface Level {
  tier: Tier;
  seed: string;
  sol: string[];
  lock: boolean[];
  tray: string[];
  /** 干擾品數量 */
  spare: number;
}

export function generate(tier: Tier, seed: string): Level {
  const R = makeRng(seedToNum(seed));
  const sol = R.pick(allSolutions());
  const clues = { l: 5, m: 3, h: 2 }[tier];
  const decoys = { l: 0, m: 2, h: 3 }[tier];
  const lock = Array<boolean>(9).fill(false);
  R.shuf([...Array(9).keys()]).slice(0, clues).forEach((i) => (lock[i] = true));
  const extra = Array.from({ length: decoys }, () => R.pick(ITEMS));
  const gridOf = () => sol.map((v, i) => (lock[i] ? v : null));
  const trayOf = () => [...sol.filter((_, i) => !lock[i]), ...extra];
  while (countFill(gridOf(), trayOf()) > 1) {
    const f = R.shuf(lock.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0));
    lock[f[0]] = true;
  }
  if (tier === 'h')
    for (const i of R.shuf([...Array(9).keys()])) {
      if (!lock[i] || lock.filter(Boolean).length <= 1) continue;
      lock[i] = false;
      if (countFill(gridOf(), trayOf()) > 1) lock[i] = true;
    }
  return { tier, seed, sol, lock, tray: R.shuf(trayOf()), spare: extra.length };
}
