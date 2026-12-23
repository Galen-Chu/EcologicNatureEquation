// 五元復育的 GameModule。tier＝'p0'..'p13'（學習路線）或 'l'/'m'/'h'（隨機）。
import type { GameModule, Hint } from '../../core/game';
import { el } from '../../core/elements';
import { PATH } from './levels';
import { GENERATOR_VERSION, generate, generatePath, verify } from './generator';
import type { FuyuLevel } from './generator';
import { BARE } from './terrain';
import { judge } from './sim';
import type { Place } from './sim';

export interface FuyuState {
  level: FuyuLevel;
  place: Place;
  tool: string;
  tries: number;
  solved: boolean;
}

export type FuyuAction =
  | { type: 'place'; i: number; tool: string }
  | { type: 'clear'; i: number }
  | { type: 'tool'; t: string }
  | { type: 'run' }
  | { type: 'back' }
  | { type: 'clearAll' }
  | { type: 'hintPlace'; i: number; t: string };

export function init(level: FuyuLevel): FuyuState {
  const firstTool = ['sun', 'rain', 'earth', 'sea'].find((t) => level.inv[t]) ?? 'sun';
  return { level, place: new Map(), tool: firstTool, tries: 0, solved: false };
}

export function left(s: FuyuState, t: string): number {
  return s.level.inv[t] - [...s.place.values()].filter((x) => x === t).length;
}

export function step(s: FuyuState, a: FuyuAction): FuyuState {
  switch (a.type) {
    case 'place': {
      if (s.level.ter[a.i] !== BARE) return s;
      const place = new Map(s.place);
      place.set(a.i, a.tool);
      return { ...s, place };
    }
    case 'clear': {
      if (!s.place.has(a.i)) return s;
      const place = new Map(s.place);
      place.delete(a.i);
      return { ...s, place };
    }
    case 'tool':
      return { ...s, tool: a.t };
    case 'back':
      return { ...s, tries: s.tries, solved: false };
    case 'clearAll':
      return { ...s, place: new Map() };
    case 'run': {
      const j = judge(s.level, s.place);
      return { ...s, tries: s.tries + 1, solved: j.ok };
    }
    case 'hintPlace': {
      const place = new Map(s.place);
      place.delete(a.i);
      if ((s.level.inv[a.t] ?? 0) - [...place.values()].filter((x) => x === a.t).length <= 0) {
        for (const [j, u] of place)
          if (u === a.t && s.level.sol.get(j) !== a.t) {
            place.delete(j);
            break;
          }
      }
      place.set(a.i, a.t);
      return { ...s, place };
    }
  }
}

export function status(s: FuyuState): 'playing' | 'won' | 'stuck' {
  return s.solved ? 'won' : 'playing';
}

function hint(s: FuyuState): Hint<FuyuAction> | null {
  if (s.solved) return null;
  for (const [i, t] of s.level.sol) {
    if (s.place.get(i) !== t) {
      return { action: { type: 'hintPlace', i, t }, reason: `在發亮的格子放${el(t).name}。` };
    }
  }
  return { action: { type: 'run' }, reason: '現在的佈置就是一組解法，按「開始循環」看看。' };
}

function generateTier(tier: string, seed: string): FuyuLevel {
  if (tier.startsWith('p')) return generatePath(PATH[Number(tier.slice(1))].seed, PATH[Number(tier.slice(1))].spec);
  return generate(tier as 'l' | 'm' | 'h', seed);
}

export const fuyu: GameModule<FuyuLevel, FuyuState, FuyuAction> = {
  key: 'fuyu',
  generatorVersion: GENERATOR_VERSION,
  tiers: [...PATH.map((_, k) => `p${k}`), 'l', 'm', 'h'],
  generate: generateTier,
  verify,
  init,
  step,
  status,
  hint,
};
