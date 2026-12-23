// 五元矩陣的 GameModule。tier＝'main'（固定 8 題，種子只決定選項洗牌順序）。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import { has, react } from '../../core/elements';
import { QUESTIONS, TIER } from './levels';
import type { Action, GameState, Level } from './rules';
import { answerOf, generate, idsOfLevel, init, sameBag, status, step } from './rules';

export const GENERATOR_VERSION = 1;

function hint(s: GameState): Hint<Action> | null {
  const q = s.qs[s.cur];
  if (q.solved) return null;
  return { action: { type: 'hint' }, reason: s.level.questions[s.cur].hint };
}

/**
 * 題目完整性驗證（規格 docs/games/02：人工驗算＋結構檢查）：
 * 1. 結構：8 題、問號在索引 8、元素都存在於 data
 * 2. 唯一解：選項兩兩相異、恰有一個等於答案
 * 3. 配方題：前兩列與 data/recipes.json 一致，正解＝react(第三列前兩格)
 */
function verify(level: Level): VerifyResult {
  if (level.questions.length !== QUESTIONS.length)
    return { ok: false, reason: `題數應為 ${QUESTIONS.length}，實為 ${level.questions.length}` };
  for (const id of idsOfLevel(level)) {
    if (!has(id)) return { ok: false, reason: `未知元素：${id}` };
  }
  for (let i = 0; i < level.questions.length; i++) {
    const q = level.questions[i];
    const src = QUESTIONS[i];
    if (q.grid[8] !== null || q.grid.slice(0, 8).some((c) => !c || !c.length))
      return { ok: false, reason: `第 ${i + 1} 題格子結構錯誤` };
    if (q.correct < 0 || q.correct >= q.options.length)
      return { ok: false, reason: `第 ${i + 1} 題正解索引超出範圍` };
    // 選項兩兩相異（多重集）＝選擇題唯一解
    for (let a = 0; a < q.options.length; a++)
      for (let b = a + 1; b < q.options.length; b++)
        if (sameBag(q.options[a], q.options[b]))
          return { ok: false, reason: `第 ${i + 1} 題選項 ${a + 1} 與 ${b + 1} 相同` };
    // 與手作資料比對（規則名＋提示＋解說＋題面）
    if (q.rule !== src.rule || q.hint !== src.hint || q.explain !== src.explain)
      return { ok: false, reason: `第 ${i + 1} 題文字與手作資料不符` };
    for (let c = 0; c < 9; c++) {
      const g = q.grid[c];
      const g0 = src.grid[c];
      if ((g === null) !== (g0 === null) || (g && g0 && !sameBag(g, g0)))
        return { ok: false, reason: `第 ${i + 1} 題第 ${c + 1} 格與手作資料不符` };
    }
    // 正解檢查：recipe 題由配方推導並驗證前兩列算式；其餘對手作答案
    if (src.recipe) {
      const r0 = react(q.grid[0]![0], q.grid[1]![0]);
      const r1 = react(q.grid[3]![0], q.grid[4]![0]);
      if (r0 !== q.grid[2]![0] || r1 !== q.grid[5]![0])
        return { ok: false, reason: `第 ${i + 1} 題前兩列與 data/recipes.json 不一致` };
    }
    const ans = answerOf(src);
    if (!sameBag(q.options[q.correct], ans))
      return { ok: false, reason: `第 ${i + 1} 題正解不等於答案` };
    if (q.options.some((o, k) => k !== q.correct && sameBag(o, ans)))
      return { ok: false, reason: `第 ${i + 1} 題正解不唯一` };
  }
  return { ok: true };
}

export const juzhen: GameModule<Level, GameState, Action> = {
  key: 'juzhen',
  generatorVersion: GENERATOR_VERSION,
  tiers: [TIER],
  generate,
  verify,
  init,
  step,
  status,
  hint,
};
