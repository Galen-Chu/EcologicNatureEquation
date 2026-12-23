// 五元復育——地形常數與鄰格工具。
export const BARE = 0;
export const SEA = 1;
export const ROCK = 2;
export const ICEA = 3; // ╱
export const ICEB = 4; // ╲
export const WOOD = 5;
export const NEST = 6;

export const isIce = (t: number) => t === ICEA || t === ICEB;

export function nb4(n: number, i: number): number[] {
  const r = Math.floor(i / n);
  const c = i % n;
  const o: number[] = [];
  if (r > 0) o.push(i - n);
  if (r < n - 1) o.push(i + n);
  if (c > 0) o.push(i - 1);
  if (c < n - 1) o.push(i + 1);
  return o;
}

export function nb8(n: number, i: number): number[] {
  const r = Math.floor(i / n);
  const c = i % n;
  const o: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const y = r + dr;
      const x = c + dc;
      if (y >= 0 && y < n && x >= 0 && x < n) o.push(y * n + x);
    }
  return o;
}
