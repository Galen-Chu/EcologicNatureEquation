// 五元合成——純規則。背包選兩個元素放上合成台：有配方則消耗兩者產生新元素；
// 沒有配方不消耗（只提示沒反應）。關卡模式元素有限；自由實驗無限使用。
import { react } from '../../core/elements';
import { LEVELS, SANDBOX } from './levels';

export type Tier = string; // 關卡代號：'0'..'5' 或 'sandbox'

export interface Level {
  tier: Tier;
  name: string;
  intro: string;
  /** null＝自由實驗（無限） */
  inv: Record<string, number> | null;
  target: string | null;
  hint: string | null;
}

export interface GameState {
  level: Level;
  inv: Record<string, number>;
  sel: string[];
  hist: Record<string, number>[];
  /** 本次遊玩中已發現（含載入前存檔帶入，由 view 處理；本欄是遊戲內事實） */
  disc: Set<string>;
  done: boolean;
}

export type Action =
  | { type: 'pick'; id: string }
  | { type: 'clearSlot'; i: number }
  | { type: 'combine' }
  | { type: 'undo' }
  | { type: 'reset' };

export const isSandbox = (s: GameState) => s.level.inv === null;

export function generate(tier: Tier): Level {
  if (tier === SANDBOX) {
    return { tier, name: '自由實驗', intro: '已發現的元素都能無限使用。新組合會記進圖鑑。', inv: null, target: null, hint: null };
  }
  const L = LEVELS[Number(tier)];
  if (!L) throw new Error(`未知關卡：${tier}`);
  return { tier, name: L.name, intro: L.intro, inv: { ...L.inv }, target: L.target, hint: L.hint };
}

export function init(level: Level, disc: Iterable<string> = []): GameState {
  return {
    level,
    inv: level.inv ? { ...level.inv } : {},
    sel: [],
    hist: [],
    disc: new Set(disc),
    done: false,
  };
}

/** 合成結果；沒有配方回 null */
export function combineResult(a: string, b: string): string | null {
  return react(a, b);
}

/** 目前背包是否還有任何可合成組合（卡關偵測） */
export function hasMove(inv: Record<string, number>): boolean {
  const ids = Object.keys(inv).filter((x) => inv[x] > 0);
  for (let i = 0; i < ids.length; i++)
    for (let j = i; j < ids.length; j++) {
      if (i === j && inv[ids[i]] < 2) continue;
      if (react(ids[i], ids[j])) return true;
    }
  return false;
}

export function step(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'pick': {
      if (s.done || s.sel.length >= 2) return s;
      // 關卡模式：只剩一個的同元素不能跟自己合（原型行為）
      if (!isSandbox(s) && s.sel.length === 1 && s.sel[0] === a.id && (s.inv[a.id] ?? 0) < 2) return s;
      return { ...s, sel: [...s.sel, a.id] };
    }
    case 'clearSlot': {
      if (a.i < 0 || a.i >= s.sel.length) return s;
      const sel = s.sel.slice();
      sel.splice(a.i, 1);
      return { ...s, sel };
    }
    case 'combine': {
      if (s.done || s.sel.length !== 2) return s;
      const [a2, b2] = s.sel;
      const r = react(a2, b2);
      if (!r) return { ...s, sel: [] }; // 沒反應：不消耗，清空台面
      const hist = isSandbox(s) ? s.hist : [...s.hist, { ...s.inv }];
      let inv = s.inv;
      if (!isSandbox(s)) {
        inv = { ...s.inv };
        inv[a2]--;
        inv[b2]--;
        inv[r] = (inv[r] ?? 0) + 1;
      }
      const disc = new Set(s.disc);
      disc.add(r);
      const done = s.level.target !== null && (inv[s.level.target] ?? 0) > 0;
      return { ...s, inv, sel: [], hist, disc, done };
    }
    case 'undo': {
      if (isSandbox(s) || !s.hist.length) return s;
      const hist = s.hist.slice(0, -1);
      const inv = { ...s.hist[s.hist.length - 1] };
      return { ...s, inv, hist, sel: [], done: false };
    }
    case 'reset':
      return init(s.level, s.disc);
  }
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  if (s.done) return 'won';
  if (!isSandbox(s) && !hasMove(s.inv)) return 'stuck';
  return 'playing';
}
