// 五元獻祭——純規則。放祭品上祭壇→拆成基本元素計數與目標完全相同→啟動法陣；
// 庫存跨儀式共用；退回上一場可全額取回祭品。
import { el } from '../../core/elements';
import type { Level } from './generator';
import { sameTally, tally } from './generator';

export interface GameState {
  level: Level;
  cur: number;
  slots: (string | null)[];
  inv: Record<string, number>;
  /** 已完成的每場祭品（退回用） */
  done: string[][];
  note: { text: string; cls?: string } | null;
}

export type Action =
  | { type: 'offer'; id: string }
  | { type: 'take'; slot: number }
  | { type: 'go' }
  | { type: 'undo' }
  | { type: 'hint' }
  | { type: 'clear' };

const slotCount = (s: GameState): number =>
  s.cur < s.level.targets.length ? s.level.plans[s.cur].length + s.level.slack : 0;

export function setSlots(s: GameState): GameState {
  return { ...s, slots: Array(slotCount(s)).fill(null) };
}

export function init(level: Level): GameState {
  return setSlots({
    level,
    cur: 0,
    slots: [],
    inv: { ...level.inv },
    done: [],
    note: null,
  });
}

export function step(s: GameState, a: Action): GameState {
  const P: GameState = { ...s, slots: [...s.slots], inv: { ...s.inv }, done: [...s.done] };
  switch (a.type) {
    case 'offer': {
      if ((P.inv[a.id] ?? 0) <= 0) return s;
      const j = P.slots.indexOf(null);
      if (j < 0) {
        P.note = { text: '祭壇放滿了。先拿回一個祭品。' };
        return P;
      }
      P.slots[j] = a.id;
      P.inv[a.id]--;
      return P;
    }
    case 'take': {
      const v = P.slots[a.slot];
      if (!v) return s;
      P.inv[v]++;
      P.slots[a.slot] = null;
      return P;
    }
    case 'undo': {
      if (!P.cur) return s;
      clearSlots(P);
      P.cur--;
      const back = P.done.pop()!;
      back.forEach((id) => (P.inv[id] = (P.inv[id] ?? 0) + 1));
      const back2 = setSlots(P);
      back2.note = { text: `退回第 ${P.cur + 1} 場儀式，祭品已放回庫存。`, cls: '' };
      return back2;
    }
    case 'go': {
      const need = tally([P.level.targets[P.cur]]);
      const items = P.slots.filter(Boolean) as string[];
      const have = tally(items);
      if (!items.length) {
        P.note = { text: '祭壇上還沒有祭品。' };
        return P;
      }
      if (!sameTally(need, have)) {
        const more = Object.keys(have)
          .filter((b) => (have[b] ?? 0) > (need[b] ?? 0))
          .map(nameOf);
        const less = Object.keys(need)
          .filter((b) => (need[b] ?? 0) > (have[b] ?? 0))
          .map(nameOf);
        P.note = {
          text: `成分不對：${more.length ? `多了${more.join('、')}` : ''}${more.length && less.length ? '，' : ''}${less.length ? `少了${less.join('、')}` : ''}。`,
        };
        return P;
      }
      P.done.push(items);
      P.cur++;
      const next = setSlots(P);
      if (next.cur < next.level.targets.length)
        next.note = { text: `召喚出${nameOf(next.level.targets[next.cur - 1])}了！接著進行第 ${next.cur + 1} 場。`, cls: 'good' };
      else next.note = null;
      return next;
    }
    case 'hint': {
      if (P.cur >= P.level.targets.length) return s;
      clearSlots(P);
      const plan = P.level.plans[P.cur];
      if (plan.every((id) => (P.inv[id] ?? 0) >= plan.filter((x) => x === id).length)) {
        plan.forEach((id, i) => {
          P.slots[i] = id;
          P.inv[id]--;
        });
        P.note = { text: '這是出題時準備的祭品組合，按「啟動法陣」試試。', cls: '' };
      } else {
        P.note = { text: '前面的儀式用掉了這一場需要的祭品。試試「退回上一場儀式」，換一種祭品組合。' };
      }
      return P;
    }
    case 'clear':
      clearSlots(P);
      return P;
  }
}

function clearSlots(P: GameState): void {
  P.slots.forEach((v, i) => {
    if (v) {
      P.inv[v] = (P.inv[v] ?? 0) + 1;
      P.slots[i] = null;
    }
  });
}

const nameOf = (id: string): string => el(id).name;

export interface StatusInfo {
  ok: boolean;
  text: string;
  cls?: string;
}

export function check(s: GameState): StatusInfo | null {
  if (s.cur >= s.level.targets.length) return { ok: true, text: '所有儀式都完成了！' };
  if (s.note) {
    const n = s.note;
    s.note = null;
    return { ok: false, text: n.text, cls: n.cls };
  }
  return null;
}

export function status(s: GameState): 'playing' | 'won' | 'stuck' {
  return check(s)?.ok ? 'won' : 'playing';
}
