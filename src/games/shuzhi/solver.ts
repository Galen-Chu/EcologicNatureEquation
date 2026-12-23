// 五元數織——彩色 Nonogram 行解器（DP 可行性＋聯集，自原型移植）。
// mask 每格是位元集合：bit0=可能空白，bit(1+c)=可能是顏色 c。

export type Clue = [number, number][]; // [顏色索引(1-based), 長度]

export function clueOf(line: number[]): Clue {
  const out: Clue = [];
  let cur = 0;
  let len = 0;
  for (const v of [...line, 0]) {
    if (v === cur && v) {
      len++;
      continue;
    }
    if (cur) out.push([cur, len]);
    cur = v;
    len = v ? 1 : 0;
  }
  return out;
}

/** 回傳這條線的聯集遮罩（每格可能值的位元）；無解回 null */
export function lineSolve(mask: number[], clue: Clue): Int32Array | null {
  const n = mask.length;
  const K = clue.length;
  const memo = new Map<number, boolean>();
  const blankOk = (a: number, b: number) => {
    for (let i = a; i < b; i++) if (!(mask[i] & 1)) return false;
    return true;
  };
  const colOk = (a: number, b: number, c: number) => {
    for (let i = a; i < b; i++) if (!(mask[i] & (1 << c))) return false;
    return true;
  };
  const feas = (k: number, p: number): boolean => {
    const key = k * 64 + p;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    let ok = false;
    if (k === K) ok = blankOk(p, n);
    else {
      const [c, L] = clue[k];
      for (let s = p; s + L <= n; s++) {
        if (s > p && !(mask[s - 1] & 1)) break;
        if (!colOk(s, s + L, c)) continue;
        const same = k + 1 < K && clue[k + 1][0] === c;
        const q = s + L;
        if (same) {
          if (q >= n || !(mask[q] & 1)) continue;
          if (feas(k + 1, q + 1)) {
            ok = true;
            break;
          }
        } else if (feas(k + 1, q)) {
          ok = true;
          break;
        }
      }
    }
    memo.set(key, ok);
    return ok;
  };
  if (!feas(0, 0)) return null;
  const out = new Int32Array(n);
  const seen = new Set<number>();
  const walk = (k: number, p: number): void => {
    const key = k * 64 + p;
    if (seen.has(key)) return;
    seen.add(key);
    if (k === K) {
      for (let i = p; i < n; i++) out[i] |= 1;
      return;
    }
    const [c, L] = clue[k];
    for (let s = p; s + L <= n; s++) {
      if (s > p && !(mask[s - 1] & 1)) break;
      if (!colOk(s, s + L, c)) continue;
      const same = k + 1 < K && clue[k + 1][0] === c;
      const q = s + L;
      if (same) {
        if (q >= n || !(mask[q] & 1) || !feas(k + 1, q + 1)) continue;
      } else if (!feas(k + 1, q)) continue;
      for (let i = p; i < s; i++) out[i] |= 1;
      for (let i = s; i < q; i++) out[i] |= 1 << c;
      if (same) {
        out[q] |= 1;
        walk(k + 1, q + 1);
      } else walk(k + 1, q);
    }
  };
  walk(0, 0);
  return out;
}

/** 反覆對行、列套用 lineSolve 直到收斂；無解回 null */
export function solveGrid(n: number, rows: Clue[], cols: Clue[], full: number, givens: Map<number, number>): Int32Array | null {
  const m = new Int32Array(n * n).fill(full);
  for (const [i, v] of givens) m[i] = 1 << v;
  for (let pass = 0, changed = true; changed && pass < 200; pass++) {
    changed = false;
    for (let r = 0; r < n; r++) {
      const line = [...m.slice(r * n, r * n + n)];
      const o = lineSolve(line, rows[r]!);
      if (!o) return null;
      for (let c = 0; c < n; c++) {
        const v = line[c]! & o[c]!;
        if (v !== m[r * n + c]) {
          m[r * n + c] = v;
          changed = true;
        }
      }
    }
    for (let c = 0; c < n; c++) {
      const line: number[] = [];
      for (let r = 0; r < n; r++) line.push(m[r * n + c]!);
      const o = lineSolve(line, cols[c]!);
      if (!o) return null;
      for (let r = 0; r < n; r++) {
        const v = line[r]! & o[r]!;
        if (v !== m[r * n + c]) {
          m[r * n + c] = v;
          changed = true;
        }
      }
    }
  }
  return m;
}

export const single = (v: number) => v !== 0 && !(v & (v - 1));
