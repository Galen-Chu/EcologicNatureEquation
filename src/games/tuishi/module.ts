// 五元推石的 GameModule 與遊戲規則（step：移動／推動／撞擊合成）。
import type { GameModule, Hint, VerifyResult } from '../../core/game';
import { el } from '../../core/elements';
import { DIR, ID, generateRetry, hintFor, reactCode, verify as coreVerify } from './core';
import type { Level } from './core';

export const GENERATOR_VERSION = 1;

export interface GameState {
  level: Level;
  blk: Int8Array;
  p: number;
  moves: number;
  pushes: number;
  hist: { blk: Int8Array; p: number; moves: number; pushes: number }[];
  won: boolean;
  hintUsed: boolean;
  /** 最新一次合成／撞牆的格（畫面動畫用） */
  lastMerge: number;
  bumpAt: number;
}

export type Action = { type: 'move'; d: number } | { type: 'undo' } | { type: 'reset' };

export function init(level: Level): GameState {
  return { level, blk: level.blk.slice(), p: level.p, moves: 0, pushes: 0, hist: [], won: false, hintUsed: false, lastMerge: -1, bumpAt: -1 };
}

const nameOf = (c: number) => el(ID(c)).name;

export interface MoveMsg {
  ok: boolean;
  text?: string;
  cls?: string;
}

/** 原型 step 的純邏輯版：回傳〔是否改變、訊息〕 */
export function stepMove(s: GameState, di: number, fromHint = false): { state: GameState; msg: MoveMsg } {
  if (s.won) return { state: s, msg: { ok: false } };
  const { W, wall } = s.level;
  const [dr, dc] = DIR[di]!;
  const sd = dr * W + dc;
  const t = s.p + sd;
  if (wall[t]) return { state: s, msg: { ok: false } };
  const blk = s.blk;
  if (!blk[t]) {
    const hist = [...s.hist, { blk: s.blk.slice(), p: s.p, moves: s.moves, pushes: s.pushes }];
    return { state: { ...s, p: t, moves: s.moves + 1, hist, lastMerge: -1, bumpAt: -1 }, msg: { ok: true } };
  }
  const to = t + sd;
  if (wall[to]) {
    return { state: { ...s, bumpAt: t, lastMerge: -1 }, msg: { ok: true, text: `${nameOf(blk[t]!)}後面是牆，推不動。`, cls: 'bad' } };
  }
  if (blk[to]) {
    const r = reactCode(blk[t]!, blk[to]);
    if (!r) {
      return {
        state: { ...s, bumpAt: t, lastMerge: -1 },
        msg: { ok: true, text: `${nameOf(blk[t]!)}和${nameOf(blk[to]!)}沒有配方，推不動。`, cls: 'bad' },
      };
    }
    const hist = [...s.hist, { blk: s.blk.slice(), p: s.p, moves: s.moves, pushes: s.pushes }];
    const nb = blk.slice();
    const a = nameOf(nb[t]!);
    const b = nameOf(nb[to]!);
    nb[to] = r;
    nb[t] = 0;
    const next: GameState = { ...s, blk: nb, p: t, moves: s.moves + 1, pushes: s.pushes + 1, hist, lastMerge: to, bumpAt: -1 };
    next.won = nb[next.level.goal] === next.level.tc;
    return { state: next, msg: { ok: true, text: `${a}＋${b}＝${nameOf(r)}`, cls: 'good' } };
  }
  const hist = [...s.hist, { blk: s.blk.slice(), p: s.p, moves: s.moves, pushes: s.pushes }];
  const nb = blk.slice();
  nb[to] = nb[t]!;
  nb[t] = 0;
  const next: GameState = { ...s, blk: nb, p: t, moves: s.moves + 1, pushes: s.pushes + 1, hist, lastMerge: -1, bumpAt: -1 };
  next.won = nb[next.level.goal] === next.level.tc;
  return { state: next, msg: { ok: true, text: fromHint ? undefined : '', cls: '' } };
}

export function step(s: GameState, a: Action): GameState {
  if (a.type === 'undo') {
    if (!s.hist.length) return s;
    const hist = s.hist.slice(0, -1);
    const back = s.hist[s.hist.length - 1]!;
    return { ...s, blk: back.blk.slice(), p: back.p, moves: back.moves, pushes: back.pushes, hist, won: false, lastMerge: -1, bumpAt: -1 };
  }
  if (a.type === 'reset') return init(s.level);
  return stepMove(s, a.d).state;
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  return s.won ? 'won' : 'playing';
}

function hint(s: GameState): Hint<Action> | null {
  if (s.won) return null;
  const r = hintFor(s.level, s.blk, s.p, 150000);
  if (r.err || !r.act) return null;
  return { action: { type: 'move', d: r.act[1] }, reason: `照這個路線推，還要再推 ${r.left} 次。` };
}

function gen(tier: string, seed: string): Level {
  const lv = generateRetry(tier, seed);
  if (!lv) throw new Error(`tuishi 生成失敗：${tier}-${seed}`);
  return lv;
}

function verify(level: Level): VerifyResult {
  const v = coreVerify(level);
  return v;
}

export const tuishi: GameModule<Level, GameState, Action> = {
  key: 'tuishi',
  generatorVersion: GENERATOR_VERSION,
  tiers: ['l', 'm', 'h'],
  generate: gen,
  verify,
  init,
  step,
  status,
  hint,
};
