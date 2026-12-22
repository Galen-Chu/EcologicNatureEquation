// 模 5 高斯消去求解（原型 solve() 直接移植）。
// 回傳每格按幾次（0..4）的最少（自由變數 ≤5 個時窮舉）按法；無解回 null。
import { affects, GOAL } from './rules';

const INV5 = [0, 1, 3, 2, 4]; // 模 5 乘法反元素

export function solve(n: number, cur: number[]): number[] | null {
  const N2 = n * n;
  const M: number[][] = [];
  for (let j = 0; j < N2; j++) {
    const row = Array<number>(N2 + 1).fill(0);
    for (let i = 0; i < N2; i++) if (affects(n, i).includes(j)) row[i] = 1;
    row[N2] = (((GOAL - cur[j]) % 5) + 5) % 5;
    M.push(row);
  }
  let r = 0;
  const piv: number[] = [];
  for (let c = 0; c < N2 && r < N2; c++) {
    let p = -1;
    for (let k = r; k < N2; k++) if (M[k][c]) { p = k; break; }
    if (p < 0) continue;
    [M[r], M[p]] = [M[p], M[r]];
    const iv = INV5[M[r][c]];
    for (let k = 0; k <= N2; k++) M[r][k] = (M[r][k] * iv) % 5;
    for (let k = 0; k < N2; k++) if (k !== r && M[k][c]) {
      const f = M[k][c];
      for (let q = 0; q <= N2; q++) M[k][q] = ((M[k][q] - f * M[r][q]) % 5 + 5) % 5;
    }
    piv.push(c);
    r++;
  }
  for (let k = r; k < N2; k++) if (M[k][N2]) return null;
  const free = [...Array(N2).keys()].filter((c) => !piv.includes(c));
  let best: { x: number[]; s: number } | null = null;
  const tries = Math.min(5 ** free.length, 3125);
  for (let t = 0; t < tries; t++) {
    const x = Array<number>(N2).fill(0);
    let q = t;
    for (const f of free) { x[f] = q % 5; q = Math.floor(q / 5); }
    piv.forEach((c, k) => {
      let v = M[k][N2];
      for (const f of free) v -= M[k][f] * x[f];
      x[c] = ((v % 5) + 5) % 5;
    });
    const s = x.reduce((a, b) => a + b, 0);
    if (!best || s < best.s) best = { x, s };
  }
  return best ? best.x : null;
}

/** 目前盤面的最少按數 */
export function minPresses(n: number, cur: number[]): number {
  const x = solve(n, cur);
  return x ? x.reduce((a, b) => a + b, 0) : -1;
}
