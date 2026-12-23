// 五元數織——程序風景繪製（自原型 paint 移植）。
import type { Rng } from '../../core/rng';

export interface Painting {
  g: (string | null)[];
  name: string;
}

export function paint(R: Rng, n: number, set: string[]): Painting {
  const g: (string | null)[] = Array<string | null>(n * n).fill(null);
  const at = (r: number, c: number, v: string) => {
    if (r >= 0 && r < n && c >= 0 && c < n) g[r * n + c] = v;
  };
  const has = (k: string) => set.includes(k);
  const gh = Math.max(1, Math.round((n * R.int(20, 32)) / 100));
  let h = gh;
  for (let c = 0; c < n; c++) {
    if (R.f() < 0.35) h = Math.max(1, Math.min(gh + 1, h + R.pick([-1, 1])));
    for (let r = n - h; r < n; r++) at(r, c, 'earth');
  }
  const parts: string[] = [];
  if (has('sea')) {
    const w = R.int(Math.ceil(n * 0.3), Math.ceil(n * 0.55));
    const left = R.f() < 0.5;
    for (let c = 0; c < w; c++) {
      const cc = left ? c : n - 1 - c;
      const depth = Math.max(1, gh - (c >= w - 1 ? 1 : 0));
      for (let r = n - depth; r < n; r++) at(r, cc, 'sea');
    }
    parts.push('海岸');
  }
  if (has('forest')) {
    const trees = R.int(1, n >= 8 ? 3 : 2);
    let made = 0;
    for (let k = 0; k < trees * 4 && made < trees; k++) {
      const c = R.int(0, n - 1);
      let base = 0;
      while (base < n && !g[base * n + c]) base++;
      if (base >= n || g[base * n + c] !== 'earth') continue;
      const th = R.int(2, n >= 8 ? 4 : 3);
      for (let r = base - 1; r >= base - th; r--) at(r, c, 'forest');
      if (th >= 3 && n >= 8) {
        at(base - th + 1, c - 1, 'forest');
        at(base - th + 1, c + 1, 'forest');
        if (th >= 4) {
          at(base - th + 2, c - 1, 'forest');
          at(base - th + 2, c + 1, 'forest');
        }
      }
      made++;
    }
    if (made) parts.push('森林');
  }
  if (has('sun')) {
    const r = R.int(1, Math.max(1, Math.floor(n * 0.25)));
    const c = R.int(1, n - 2);
    const big = n >= 8 && R.f() < 0.6;
    for (const [dr, dc] of [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      if (big || (!dr && !dc) || n < 8) at(r + dr, c + dc, 'sun');
    if (big && R.f() < 0.5) {
      at(r - 1, c - 1, 'sun');
      at(r + 1, c + 1, 'sun');
      at(r - 1, c + 1, 'sun');
      at(r + 1, c - 1, 'sun');
    }
  }
  if (has('rain')) {
    const drops = R.int(2, n >= 8 ? 5 : 3);
    for (let k = 0; k < drops; k++) {
      const c = R.int(0, n - 1);
      const r = R.int(0, Math.floor(n * 0.45));
      if (!g[r * n + c] && !g[(r + 1) * n + c]) {
        at(r, c, 'rain');
        if (R.f() < 0.6 && !g[(r + 1) * n + c]) at(r + 1, c, 'rain');
      }
    }
  }
  const sun = g.includes('sun');
  const rain = g.includes('rain');
  const wx = sun && rain ? '太陽雨下的' : sun ? '晴天的' : rain ? '雨中的' : '';
  return { g, name: wx + (parts.join('') || '大地') };
}
