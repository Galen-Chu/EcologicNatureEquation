// 五元數織——生成器（自原型移植）：程序繪製風景→計算線索→彩色行解器推理；
// 推不完贈送一格，再嘗試移除多餘贈送格。14 次嘗試取贈送最少者。
import { rngFromSeed } from '../../core/rng';
import type { VerifyResult } from '../../core/game';
import { paint } from './paint';
import type { Clue } from './solver';
import { clueOf, single, solveGrid } from './solver';

export const GENERATOR_VERSION = 1;

export type Tier = 'l' | 'm' | 'h';

const SPEC: Record<Tier, { n: number; set: number }> = {
  l: { n: 6, set: 3 },
  m: { n: 8, set: 4 },
  h: { n: 10, set: 5 },
};

export interface NonoLevel {
  n: number;
  /** 每格顏色索引（1-based，0=空） */
  sol: number[];
  rows: Clue[];
  cols: Clue[];
  /** 本幅使用的元素 id（索引 sol-1） */
  used: string[];
  /** 贈送線索格 */
  giv: Map<number, number>;
  name: string;
  seed: string;
}

export function generate(tier: Tier, seed: string): NonoLevel {
  const R = rngFromSeed(seed);
  const { n, set: k } = SPEC[tier];
  let best: NonoLevel | null = null;
  for (let tries = 0; tries < 14; tries++) {
    const set = ['earth', 'forest', ...R.shuf(['sun', 'sea', 'rain']).slice(0, k - 2)];
    const { g, name } = paint(R, n, set);
    const used = ['sun', 'rain', 'forest', 'earth', 'sea'].filter((x) => g.includes(x));
    if (used.length < Math.min(k, 3)) continue;
    const sol = g.map((v) => (v ? used.indexOf(v) + 1 : 0));
    const full = (1 << (used.length + 1)) - 1;
    const rows: Clue[] = [];
    const cols: Clue[] = [];
    for (let r = 0; r < n; r++) rows.push(clueOf(sol.slice(r * n, r * n + n)));
    for (let c = 0; c < n; c++) {
      const l: number[] = [];
      for (let r = 0; r < n; r++) l.push(sol[r * n + c]!);
      cols.push(clueOf(l));
    }
    const giv = new Map<number, number>();
    for (let guard = 0; guard < n * n; guard++) {
      const m = solveGrid(n, rows, cols, full, giv);
      if (!m) break;
      const open = [...m.keys()].filter((i) => !single(m[i]!));
      if (!open.length) break;
      const i = R.pick(open);
      giv.set(i, sol[i]!);
    }
    for (const i of R.shuf([...giv.keys()])) {
      const v = giv.get(i)!;
      giv.delete(i);
      const m = solveGrid(n, rows, cols, full, giv);
      if (!m || m.some((x) => !single(x))) giv.set(i, v);
    }
    const cand: NonoLevel = { n, sol, rows, cols, used, giv, name, seed };
    if (!best || giv.size < best.giv.size) best = cand;
    if (!giv.size) break;
  }
  return best!;
}

/** 驗證：從贈送格出發，純邏輯（行/列傳播）可解到全確定＝唯一解、不需猜 */
export function verify(level: NonoLevel): VerifyResult {
  const full = (1 << (level.used.length + 1)) - 1;
  const m = solveGrid(level.n, level.rows, level.cols, full, level.giv);
  if (!m) return { ok: false, reason: '贈送格造成矛盾' };
  const open = m.some((v) => !single(v));
  if (open) return { ok: false, reason: '尚有格子無法由邏輯確定' };
  for (let i = 0; i < level.n * level.n; i++) {
    const v = m[i]!;
    if (single(v) && level.sol[i] > 0 && v !== 1 << level.sol[i]!) return { ok: false, reason: '邏輯解與答案不符' };
  }
  return { ok: true, par: level.giv.size };
}
