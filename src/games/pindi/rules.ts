// 五元拼地——純規則。每回合二選一放上空地；填滿後與電腦（貪心）比分定星等。
import { el } from '../../core/elements';
import type { Level } from './generator';
import { botPlay, scoreOf } from './generator';

export interface GameState {
  level: Level;
  g: (string | null)[];
  turn: number;
  pick: number;
  hist: { g: (string | null)[]; turn: number; pick: number }[];
  /** 剛放下的格子（高亮） */
  last: number;
  /** 提示建議的格子 */
  hl: number | null;
  /** 電腦分數（關卡固定） */
  par: number;
  /** 上一步的分差（訊息用） */
  diff: number | null;
}

export type Action =
  | { type: 'select'; k: number }
  | { type: 'place'; i: number }
  | { type: 'undo' }
  | { type: 'hint' };

export function init(level: Level): GameState {
  return { level, g: [...level.g], turn: 0, pick: 0, hist: [], last: -1, hl: null, par: botPlay(level), diff: null };
}

export const over = (s: GameState): boolean => s.turn >= s.level.offers.length;

export function stars(s: GameState): number {
  const total = scoreOf(s.level, s.g).total;
  return total >= Math.ceil(s.par * 1.12) ? 3 : total >= s.par ? 2 : 1;
}

export function step(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'select': {
      if (over(s) || a.k < 0 || a.k > 1) return s;
      return { ...s, pick: a.k, hl: null };
    }
    case 'place': {
      if (over(s)) return s;
      const i = a.i;
      if (i < 0 || i >= s.level.n * s.level.n || s.g[i]) return s;
      const hist = [...s.hist, { g: [...s.g], turn: s.turn, pick: s.pick }];
      const before = scoreOf(s.level, s.g).total;
      const g = [...s.g];
      g[i] = s.level.offers[s.turn][s.pick];
      const S = scoreOf(s.level, g);
      return { ...s, g, turn: s.turn + 1, pick: 0, hist, last: i, hl: null, diff: S.total - before };
    }
    case 'undo': {
      const h = s.hist.pop();
      if (!h) return s;
      return { ...s, g: h.g, turn: h.turn, pick: h.pick, last: -1, hl: null, diff: null };
    }
    case 'hint': {
      if (over(s)) return s;
      // 與電腦同款的貪心一步：兩塊地都試，建議分數較高的那塊與位置
      const off = s.level.offers[s.turn];
      let best: { s: number; i: number; k: number } | null = null;
      for (let k = 0; k < 2; k++) {
        const e = off[k];
        const g = [...s.g];
        for (let i = 0; i < g.length; i++) {
          if (g[i]) continue;
          g[i] = e;
          const sc = scoreOf(s.level, g).total;
          g[i] = null;
          if (best === null || sc > best.s) best = { s: sc, i, k };
        }
      }
      if (!best) return s;
      return { ...s, pick: best.k, hl: best.i };
    }
  }
}

export interface CheckInfo {
  ok: boolean;
  text: string;
}

export function check(s: GameState): CheckInfo | null {
  if (!over(s)) return null;
  const S = scoreOf(s.level, s.g);
  const st = stars(s);
  return {
    ok: true,
    text: `完成！${S.total} 分，電腦 ${s.par} 分。${'★'.repeat(st)}${'☆'.repeat(3 - st)}`,
  };
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  return over(s) ? 'won' : 'playing';
}

/** 提示訊息文字 */
export function hintText(s: GameState): string {
  if (over(s) || s.hl === null || s.hl < 0) return '';
  const n = s.level.n;
  const e = s.level.offers[s.turn][s.pick];
  return `建議選${el(e).name}，放在第 ${Math.floor(s.hl / n) + 1} 行第 ${(s.hl % n) + 1} 列（發亮的那格）。`;
}
