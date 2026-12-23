// 五元翻牌——純規則。翻兩張：有配方且產物是訂單需要的才算配對；枯葉不能配。
import { el, react } from '../../core/elements';
import type { Level } from './generator';
import { LEAF, canPair } from './generator';

export interface GameState {
  level: Level;
  /** 翻開中的牌 */
  up: number[];
  /** 已配對消失的牌 */
  gone: number[];
  moves: number;
  peeks: number;
  /** 已完成的訂單產物 */
  got: string[];
  /** 剛配錯的兩張（紅框；由 view 排時間蓋回） */
  miss: number[];
  /** 偷看中（view 排時間還原） */
  peek: boolean;
  over: boolean;
  /** 結束時剩餘無法配對的牌（失敗狀態） */
  stuckLeft: string[];
  /** 最近一次配對訊息 */
  lastMsg: { text: string; cls: string } | null;
}

export type Action =
  | { type: 'flip'; i: number }
  | { type: 'flipBack' }
  | { type: 'peek' }
  | { type: 'peekEnd' };

export function init(level: Level): GameState {
  return {
    level,
    up: [],
    gone: [],
    moves: 0,
    peeks: 0,
    got: [],
    miss: [],
    peek: false,
    over: false,
    stuckLeft: [],
    lastMsg: null,
  };
}

const nameOf = (id: string): string => (id === LEAF ? '枯葉' : el(id).name);

export function needLeft(s: GameState): string[] {
  const n = [...s.level.need];
  s.got.forEach((g) => {
    const j = n.indexOf(g);
    if (j >= 0) n.splice(j, 1);
  });
  return n;
}

export function step(s: GameState, a: Action): GameState {
  const P: GameState = { ...s, up: [...s.up], gone: [...s.gone], got: [...s.got], miss: [...s.miss] };
  switch (a.type) {
    case 'flip': {
      if (P.over || P.up.length >= 2 || P.gone.includes(a.i) || P.up.includes(a.i)) return s;
      P.up.push(a.i);
      P.miss = [];
      P.lastMsg = null;
      if (P.up.length < 2) return P;
      P.moves++;
      const [x, y] = P.up;
      const r0 = react(P.level.cards[x], P.level.cards[y]);
      const r = r0 && needLeft(P).includes(r0) ? r0 : null;
      if (r) {
        P.gone.push(x, y);
        P.got.push(r);
        P.up = [];
        P.lastMsg = {
          text: `${nameOf(P.level.cards[x])}＋${nameOf(P.level.cards[y])}＝${nameOf(r)}`,
          cls: 'good',
        };
        const rest = P.level.cards.filter((e, k) => !P.gone.includes(k) && e !== LEAF);
        if (!rest.length || !canPair(rest, needLeft(P))) {
          P.over = true;
          P.stuckLeft = rest;
        }
        return P;
      }
      P.miss = [x, y];
      P.lastMsg = r0
        ? {
            text: `${nameOf(P.level.cards[x])}＋${nameOf(P.level.cards[y])}會變成${nameOf(r0)}，但訂單${
              P.level.need.includes(r0) ? `的${nameOf(r0)}已經夠了` : `不需要${nameOf(r0)}`
            }。`,
            cls: 'bad',
          }
        : { text: `${nameOf(P.level.cards[x])}和${nameOf(P.level.cards[y])}沒有配方。`, cls: 'bad' };
      return P;
    }
    case 'flipBack':
      return { ...P, up: [], miss: [] };
    case 'peek':
      if (P.over || P.up.length) return s;
      P.peeks++;
      P.peek = true;
      return P;
    case 'peekEnd':
      return { ...P, peek: false };
  }
}

export function stars(s: GameState): number {
  const P2 = s.level.need.length;
  return s.moves <= P2 * 2 && !s.peeks ? 3 : s.moves <= P2 * 3.5 ? 2 : 1;
}

export interface CheckInfo {
  ok: boolean;
  text: string;
}

export function check(s: GameState): CheckInfo | null {
  if (!s.over) return null;
  if (!s.stuckLeft.length) {
    const st = stars(s);
    return {
      ok: true,
      text: `全部配完了！翻了 ${s.moves} 次。${'★'.repeat(st)}${'☆'.repeat(3 - st)}`,
    };
  }
  return {
    ok: false,
    text: `剩下 ${s.stuckLeft.length} 張牌怎麼都配不起來：${s.stuckLeft.map(nameOf).join('、')}。下次先想好怎麼配。`,
  };
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  if (!s.over) return 'playing';
  return s.stuckLeft.length ? 'stuck' : 'won';
}
