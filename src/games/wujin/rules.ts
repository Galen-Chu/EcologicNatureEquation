// 五元無盡——純規則。無限題庫：答對計分、自動模式連續答對升級／連續失手降級。
import type { Level, Tier } from './generator';

export type Mode = Tier | 'auto';

export interface PerRule {
  n: number;
  f: number;
}
export interface Stats {
  /** 自動模式目前的難度 */
  lv: Tier;
  up: number;
  down: number;
  solved: number;
  first: number;
  streak: number;
  best: number;
  per: Record<string, PerRule>;
}

export interface GameState {
  level: Level;
  mode: Mode;
  stats: Stats;
  /** 本 session 的第幾題（題號顯示用） */
  count: number;
  wrong: number[];
  done: boolean;
  hinted: boolean;
  /** 答對後的一次性備註（升降級通知），view 顯示後即可丟棄 */
  note: string;
}

export type Action =
  | { type: 'choose'; opt: number }
  | { type: 'skip' }
  | { type: 'hint' }
  | { type: 'setMode'; mode: Mode }
  | { type: 'resetStats' };

export const TIER_NAME: Record<Tier, string> = { l: '初階', m: '中階', h: '高階' };

export function freshStats(): Stats {
  return { lv: 'l', up: 0, down: 0, solved: 0, first: 0, streak: 0, best: 0, per: {} };
}

/** 下一題該用的難度（自動模式看 stats.lv） */
export function tierNow(s: GameState): Tier {
  return s.mode === 'auto' ? s.stats.lv : s.mode;
}

export function init(level: Level, mode: Mode = 'auto', stats: Stats = freshStats(), count = 1): GameState {
  return { level, mode, stats, count, wrong: [], done: false, hinted: false, note: '' };
}

export function step(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'choose': {
      if (s.done || s.wrong.includes(a.opt) || a.opt < 0 || a.opt >= s.level.opts.length) return s;
      if (a.opt !== 0) return { ...s, wrong: [...s.wrong, a.opt] };
      // 答對（opts[0] 恆為正解）
      const first = s.wrong.length === 0;
      const stats: Stats = { ...s.stats, per: { ...s.stats.per } };
      const p = stats.per[s.level.rule] ?? { n: 0, f: 0 };
      stats.per[s.level.rule] = { n: p.n + 1, f: p.f + (first ? 1 : 0) };
      stats.solved++;
      if (first) {
        stats.first++;
        stats.streak++;
        stats.best = Math.max(stats.best, stats.streak);
      } else stats.streak = 0;
      let note = '';
      if (s.mode === 'auto') {
        if (first) {
          stats.up++;
          stats.down = 0;
        } else {
          stats.down++;
          stats.up = 0;
        }
        const L: Tier[] = ['l', 'm', 'h'];
        const i = L.indexOf(stats.lv);
        if (stats.up >= 3 && i < 2) {
          stats.lv = L[i + 1];
          stats.up = 0;
          note = `　連續答對三題，下一題升到${TIER_NAME[stats.lv]}。`;
        }
        if (stats.down >= 2 && i > 0) {
          stats.lv = L[i - 1];
          stats.down = 0;
          note = `　下一題先回到${TIER_NAME[stats.lv]}。`;
        }
      }
      return { ...s, stats, done: true, note };
    }
    case 'skip':
      return { ...s, stats: { ...s.stats, streak: 0 } };
    case 'hint': {
      if (s.done || s.hinted) return s;
      return { ...s, hinted: true };
    }
    case 'setMode':
      return { ...s, mode: a.mode };
    case 'resetStats':
      return { ...s, stats: freshStats() };
  }
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  return s.done ? 'won' : 'playing';
}
