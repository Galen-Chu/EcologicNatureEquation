// 五元無盡——出題器（自原型移植；資料改讀 data/，亂數改用 core/rng）。
// 12 種規則的 3×3 矩陣題：抽規則→生成→唯一性檢查（不合重抽）→依誤讀規則產生誘答。
import { BASE_IDS, CYCLE, ELEMENTS, RECIPES, has } from '../../core/elements';
import type { Rng } from '../../core/rng';
import { makeRng, seedToNum } from '../../core/rng';

export type Tier = 'l' | 'm' | 'h';

export const ORDER: string[] = ELEMENTS.map((e) => e.id);
export const RAW: [string, string, string][] = RECIPES.map((r) => [r.a, r.b, r.result]);
const BASE = BASE_IDS;

const rep = (id: string, n: number): string[] => Array(n).fill(id);
const uniq = (a: string[]): string[] => [...new Set(a)];
const sortC = (a: string[]): string[] => [...a].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
const K = (c: string[]): string => sortC(c).join(',');
const mod = (a: number, n: number): number => ((a % n) + n) % n;
const N = (id: string): string => {
  const e = ELEMENTS.find((x) => x.id === id);
  return e ? e.name : id;
};
const cycName = CYCLE.map(N).join('→');

// 數量規則唯一性：能解釋前兩列的算術規則對第三列答案必須一致
const CF: ((a: number, b: number) => number)[] = [
  (a, b) => 2 * b - a,
  (a, b) => a + b,
  (a, b) => a - b,
  (a, b) => a * b,
];
function countUnique(rows: [number, number, number][]): boolean {
  const fit = CF.filter((fn) => rows.slice(0, 2).every(([a, b, c]) => fn(a, b) === c));
  return new Set(fit.map((fn) => fn(rows[2][0], rows[2][1]))).size === 1;
}

export interface OpDef {
  n: string;
  ex: string;
  hint: string;
  f: (A: string[], B: string[]) => string[];
}
export const OPS: Record<string, OpDef> = {
  union: {
    n: '疊加',
    ex: '第三格是前兩格疊在一起的結果，兩格的元素全部留下。',
    hint: '第三格裡的東西，在前兩格都找得到。',
    f: (A, B) => uniq([...A, ...B]),
  },
  xor: {
    n: '抵消',
    ex: '兩格都有的元素會互相抵消，只出現在一格的才留下。',
    hint: '比較前兩格，哪些元素在第三格不見了？',
    f: (A, B) => [...A.filter((x) => !B.includes(x)), ...B.filter((x) => !A.includes(x))],
  },
  inter: {
    n: '共同',
    ex: '只有前兩格都出現的元素，才會留在第三格。',
    hint: '第三格的元素，前兩格是不是都有？',
    f: (A, B) => A.filter((x) => B.includes(x)),
  },
  diff: {
    n: '扣除',
    ex: '第一格拿掉第二格也有的元素，剩下的就是第三格。',
    hint: '第三格和第一格比，少了什麼？少掉的東西在哪裡出現過？',
    f: (A, B) => A.filter((x) => !B.includes(x)),
  },
};

interface GenOut {
  rule: string;
  rows: string[][][];
  ex: string;
  hint: string;
  cand: string[][];
}

const GEN: Record<string, (R: Rng, t: Tier) => GenOut | null> = {
  recipe(R, t) {
    const pool = t === 'l' ? RAW.filter(([a, b]) => BASE.includes(a) && BASE.includes(b)) : RAW;
    const rs: [string, string, string][] = [];
    for (const x of R.shuf(pool)) if (rs.length < 3 && !rs.some((y) => y[2] === x[2])) rs.push(x);
    const rows = rs.map(([a, b, r]) => (R.f() < 0.5 ? [[a], [b], [r]] : [[b], [a], [r]]));
    const [a, b, r] = rs[2];
    return {
      rule: '合成規則',
      rows,
      hint: '把每一列當成一條算式。卡住的話可以打開右邊的配方參考。',
      ex: `每一列都是「第一格＋第二格＝第三格」，配方和合成遊戲相同。這一列是 ${N(a)}＋${N(b)}＝${N(r)}。`,
      cand: [[a], [b], ...R.shuf(pool).map((x) => [x[2]])],
    };
  },
  recipe2(R) {
    const pool = RAW.filter(([a, b]) => !BASE.includes(a) && !BASE.includes(b));
    const [x, y, z] = R.pick(pool);
    const px = R.pick(RAW.filter((q) => q[2] === x));
    const py = R.pick(RAW.filter((q) => q[2] === y));
    const rows = [
      [[px[0]], [px[1]], [x]],
      [[py[0]], [py[1]], [y]],
      [[x], [y], [z]],
    ];
    return {
      rule: '二階合成',
      rows,
      hint: '第一列和第二列的答案，在第三列又出現了。',
      ex: `前兩列合成出${N(x)}和${N(y)}，第三列再把它們合在一起：${N(x)}＋${N(y)}＝${N(z)}。`,
      cand: RAW.filter((q) => q.includes(x) || q.includes(y))
        .map((q) => [q[2]])
        .concat([[x], [y]]),
    };
  },
  count(R, t) {
    const els = R.shuf(BASE).slice(0, 3);
    const d = t === 'l' ? R.pick([1, -1]) : R.pick([1, -1, 2, -2]);
    const lo = Math.max(1, 1 - 2 * d);
    const hi = Math.min(6, 6 - 2 * d);
    const cs = els.map(() => {
      const s = R.int(lo, hi);
      return [s, s + d, s + 2 * d] as [number, number, number];
    });
    if (!countUnique(cs)) return null;
    const rows = els.map((e, i) => cs[i].map((n2) => rep(e, n2)));
    const v = cs[2][2];
    const e = els[2];
    return {
      rule: '數量遞增',
      rows,
      hint: '每一列只有一種元素，數一數每格有幾個。',
      ex: `每一列的數量每格${d > 0 ? '增加' : '減少'} ${Math.abs(d)} 個。第三列是 ${cs[2].join('、')}。`,
      cand: [rep(e, v + d), rep(e, v - d), rep(els[0], v), rep(els[1], v)],
    };
  },
  countOp(R) {
    const els = R.shuf(BASE).slice(0, 3);
    const op = R.pick(['add', 'sub'] as const);
    const cs = els
      .map(() => {
        if (op === 'add') {
          const a = R.int(1, 5);
          return [a, R.int(1, 6 - a)];
        }
        const a = R.int(2, 6);
        return [a, R.int(1, a - 1)];
      })
      .map(([a, b]) => [a, b, op === 'add' ? a + b : a - b] as [number, number, number]);
    if (!countUnique(cs)) return null;
    const rows = els.map((e, i) => cs[i].map((n2) => rep(e, n2)));
    const [a, b, v] = cs[2];
    const e = els[2];
    return {
      rule: '數量運算',
      rows,
      hint: '比較第三格和前兩格的數量，是加起來還是減掉？',
      ex: `每一列第三格的數量＝第一格${op === 'add' ? '＋' : '－'}第二格。${a}${op === 'add' ? '＋' : '－'}${b}＝${v}。`,
      cand: [rep(e, op === 'add' ? Math.abs(a - b) : a + b), rep(e, v + 1), rep(e, v - 1), rep(els[0], v)],
    };
  },
  latin(R, t) {
    const syms = R.shuf(t === 'l' ? BASE : ORDER).slice(0, 3);
    const rp = R.shuf([0, 1, 2]);
    const cp = R.shuf([0, 1, 2]);
    const rows = [0, 1, 2].map((r) => [0, 1, 2].map((c) => [syms[(rp[r] + cp[c]) % 3]]));
    return {
      rule: '不重複排列',
      rows,
      hint: '看看每一列、每一行各有哪些元素。',
      ex: `每一列、每一行都剛好出現${syms.map(N).join('、')}各一次，就像數獨。`,
      cand: [...syms.map((s) => [s]), [R.pick(ORDER.filter((x) => !syms.includes(x)))]],
    };
  },
  cycle(R, t) {
    const k = t === 'l' ? 1 : R.pick([1, -1, 2, -2]);
    const m = R.pick([1, 2, -1, -2]);
    const s = R.int(0, 4);
    const rows = [0, 1, 2].map((r) => [0, 1, 2].map((c) => [CYCLE[mod(s + r * m + c * k, 5)]]));
    return {
      rule: '生態循環',
      rows,
      hint: '元素照生態循環的順序排，答案在右邊的參考裡。看每格之間走了幾步。',
      ex: `沿著生態循環（${cycName}）每格${k > 0 ? '往後' : '往回'}走 ${Math.abs(k)} 步。`,
      cand: CYCLE.map((x) => [x]),
    };
  },
  set(R) {
    const op = R.pick(Object.keys(OPS));
    const sub = (): string[] => sortC(R.shuf(BASE).slice(0, R.int(1, 3)));
    const rows = [0, 1, 2].map(() => {
      const A = sub();
      const B = sub();
      return [A, B, sortC(OPS[op].f(A, B))];
    });
    if (rows.some(([A, B, C]) => !C.length || C.length > 4 || K(A) === K(B))) return null;
    const fit = Object.values(OPS).filter((o) =>
      rows.slice(0, 2).every(([A, B, C]) => K(o.f(A, B)) === K(C)),
    );
    if (new Set(fit.map((o) => K(o.f(rows[2][0], rows[2][1])))).size !== 1) return null;
    const [A, B] = rows[2];
    return {
      rule: OPS[op].n,
      rows,
      hint: OPS[op].hint,
      ex: OPS[op].ex,
      cand: [...Object.values(OPS).map((o) => sortC(o.f(A, B))), A, B],
    };
  },
  double(R) {
    const syms = R.shuf(BASE).slice(0, 3);
    const cnt = R.shuf([1, 2, 3, 4]).slice(0, 3);
    const col = R.f() < 0.5;
    const rp = R.shuf([0, 1, 2]);
    const cp = R.shuf([0, 1, 2]);
    const rq = R.shuf([0, 1, 2]);
    const cq = R.shuf([0, 1, 2]);
    const el = (r: number, c: number) => syms[(rp[r] + cp[c]) % 3];
    const n = (r: number, c: number) => (col ? cnt[c] : cnt[(rq[r] + cq[c]) % 3]);
    const pairs = new Set<string>();
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) pairs.add(el(r, c) + String(n(r, c)));
    if (pairs.size < 5) return null; // 元素與數量必須獨立變化
    const rows = [0, 1, 2].map((r) => [0, 1, 2].map((c) => rep(el(r, c), n(r, c))));
    const e = el(2, 2);
    const v = n(2, 2);
    return {
      rule: '雙重規則',
      rows,
      hint: '把「是哪種元素」和「有幾個」分開來看。',
      ex: `元素的種類像數獨一樣每列、每行不重複；數量${
        col ? '由每一行決定（同一行數量相同）' : '也是每列、每行不重複'
      }。所以是 ${v} 個${N(e)}。`,
      cand: [...syms.map((s) => rep(s, v)), ...cnt.map((x) => rep(e, x))],
    };
  },
  recipeCount(R) {
    const rs: [string, string, string][] = [];
    for (const x of R.shuf(RAW)) if (rs.length < 3 && !rs.some((y) => y[2] === x[2])) rs.push(x);
    const cs = rs
      .map(() => {
        const a = R.int(1, 4);
        return [a, R.int(1, 6 - a)];
      })
      .map(([a, b]) => [a, b, a + b] as [number, number, number]);
    if (!countUnique(cs)) return null;
    const rows = rs.map(([a, b, r], i) => [rep(a, cs[i][0]), rep(b, cs[i][1]), rep(r, cs[i][2])]);
    const [a, b, r] = rs[2];
    const [x, y, v] = cs[2];
    return {
      rule: '合成＋數量',
      rows,
      hint: '元素和數量各有一條規則：一條來自配方，一條是算術。',
      ex: `元素照配方合成（${N(a)}＋${N(b)}＝${N(r)}），數量則是前兩格相加（${x}＋${y}＝${v}）。`,
      cand: [rep(r, v - 1), rep(r, v + 1), rep(r, Math.abs(x - y) || 1), rep(a, v), rep(b, v)],
    };
  },
};

const POOL: Record<Tier, string[]> = {
  l: ['recipe', 'count', 'latin', 'cycle'],
  m: ['set', 'set', 'set', 'recipe2', 'countOp', 'cycle', 'latin', 'recipe'],
  h: ['double', 'double', 'recipeCount', 'recipeCount', 'set', 'recipe2', 'countOp', 'cycle'],
};
const NO_T = ['latin', 'double'];

function mutations(ans: string[], els: string[]): string[][] {
  const ids = uniq(ans);
  const out: string[][] = [];
  if (ids.length === 1) {
    const e = ids[0];
    const v = ans.length;
    out.push(rep(e, v + 1), rep(e, v - 1));
    els.forEach((x) => x !== e && out.push(rep(x, v)));
  } else {
    ids.forEach((x) => out.push(ans.filter((y) => y !== x)));
    els.forEach((x) => !ids.includes(x) && out.push([...ans, x]));
  }
  return out;
}

export interface Level {
  tier: Tier;
  seed: string;
  rule: string;
  rows: string[][][];
  ans: string[];
  ex: string;
  hint: string;
  trans: boolean;
  tries: number;
  /** opts[0] 恆為正解；order 是顯示順序（order[n]＝第 n 個位置的選項索引） */
  opts: string[][];
  order: number[];
}

export function make(tier: Tier, seed: string): Level {
  const R = makeRng(seedToNum(seed));
  let out: GenOut | null = null;
  const key = R.pick(POOL[tier]);
  let tries = 0;
  while (!out && tries < 400) {
    tries++;
    out = GEN[key](R, tier);
  }
  if (!out) out = GEN.latin(R, tier)!;
  let { rows, ex, hint } = out;
  let trans = false;
  if (tier === 'h' && !NO_T.includes(key) && R.f() < 0.5) {
    trans = true;
    rows = [0, 1, 2].map((r) => [0, 1, 2].map((c) => rows[c][r]));
    ex = '這題要直著看：每一行由上往下是同一條規則。' + ex;
    hint = '試試看直的方向。' + hint;
  }
  return finish(tier, seed, out.rule, rows, ex, hint, trans, tries, out.cand, R);
}

function finish(
  tier: Tier,
  seed: string,
  rule: string,
  rows: string[][][],
  ex: string,
  hint: string,
  trans: boolean,
  tries: number,
  cand: string[][],
  R: Rng,
): Level {
  const ans = rows[2][2];
  const need = tier === 'h' ? 5 : 4;
  const seen = new Set([K(ans)]);
  const opts: string[][] = [ans];
  const els = uniq(rows.flat(2));
  for (const c of [...R.shuf(cand), ...R.shuf(mutations(ans, els))]) {
    if (opts.length >= need) break;
    if (!c.length || c.length > 6 || c.some((x) => !has(x))) continue;
    const k = K(c);
    if (seen.has(k)) continue;
    seen.add(k);
    opts.push(sortC(c));
  }
  for (const x of R.shuf(ORDER)) {
    if (opts.length >= need) break;
    if (!seen.has(x)) {
      seen.add(x);
      opts.push([x]);
    }
  }
  return { tier, seed, rule, rows, ans, ex, hint, trans, tries, opts, order: R.shuf(opts.map((_, i) => i)) };
}
