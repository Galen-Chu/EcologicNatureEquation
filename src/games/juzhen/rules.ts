// 五元矩陣——純規則。觀察 3×3 矩陣前兩列推出規則，從選項挑出問號那一格。
// 選項順序由種子決定（mulberry32）；答錯不扣分，記錄是否一次答對。
import { react } from '../../core/elements';
import { rngFromSeed } from '../../core/rng';
import { QUESTIONS, TIER, type Question } from './levels';

export interface LevelQ {
  rule: string;
  hint: string;
  explain: string;
  grid: (string[] | null)[];
  /** 已洗牌的選項（正解在其中，correct 指向它） */
  options: string[][];
  correct: number;
}

export interface Level {
  tier: string;
  questions: LevelQ[];
}

export interface QState {
  wrong: number[];
  hinted: boolean;
  solved: boolean;
}

export interface GameState {
  level: Level;
  cur: number;
  qs: QState[];
}

export type Action =
  | { type: 'choose'; opt: number }
  | { type: 'goto'; i: number }
  | { type: 'hint' }
  | { type: 'restart' };

/** 多重集相等（排序後比對） */
export function sameBag(a: string[], b: string[]): boolean {
  return a.length === b.length && [...a].sort().join(',') === [...b].sort().join(',');
}

/** 題目的正解：recipe 題由 data/ 配方推導，其餘為手作答案 */
export function answerOf(q: Question): string[] {
  if (q.recipe) {
    const r = react(q.grid[6]![0], q.grid[7]![0]);
    if (!r) throw new Error(`配方推導失敗：${q.grid[6]![0]}＋${q.grid[7]![0]}`);
    return [r];
  }
  return q.answer!;
}

export function generate(tier: string, seed: string): Level {
  if (tier !== TIER) throw new Error(`未知難度：${tier}`);
  const rng = rngFromSeed(seed);
  const questions = QUESTIONS.map((q) => {
    const ans = answerOf(q);
    const options = rng.shuf([ans, ...q.wrong]);
    return {
      rule: q.rule,
      hint: q.hint,
      explain: q.explain,
      grid: q.grid,
      options,
      correct: options.findIndex((o) => sameBag(o, ans)),
    };
  });
  return { tier, questions };
}

export function init(level: Level): GameState {
  return {
    level,
    cur: 0,
    qs: level.questions.map(() => ({ wrong: [], hinted: false, solved: false })),
  };
}

export function step(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'choose': {
      const q = s.qs[s.cur];
      if (q.solved || q.wrong.includes(a.opt) || a.opt < 0 || a.opt >= s.level.questions[s.cur].options.length)
        return s;
      if (a.opt === s.level.questions[s.cur].correct) {
        const qs = s.qs.slice();
        qs[s.cur] = { ...q, solved: true };
        return { ...s, qs };
      }
      const qs = s.qs.slice();
      qs[s.cur] = { ...q, wrong: [...q.wrong, a.opt] };
      return { ...s, qs };
    }
    case 'goto': {
      if (a.i < 0 || a.i >= s.level.questions.length) return s;
      // 原型行為：切到別題再回來，該題的答錯標記會重置（已解開與提示紀錄保留）
      const qs = s.qs.slice();
      qs[a.i] = { ...qs[a.i], wrong: [] };
      return { ...s, cur: a.i, qs };
    }
    case 'hint': {
      const q = s.qs[s.cur];
      if (q.solved || q.hinted) return s;
      const qs = s.qs.slice();
      qs[s.cur] = { ...q, hinted: true };
      return { ...s, qs };
    }
    case 'restart':
      return init(s.level);
  }
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  return s.qs.every((q) => q.solved) ? 'won' : 'playing';
}

/** 題目用到的所有元素 id（供 verify 檢查是否都存在於 data） */
export function idsOfLevel(level: Level): string[] {
  const ids: string[] = [];
  for (const q of level.questions) {
    for (const cell of q.grid) if (cell) ids.push(...cell);
    for (const o of q.options) ids.push(...o);
  }
  return ids;
}
