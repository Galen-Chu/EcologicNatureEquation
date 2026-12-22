// 元素系統（C-01）：唯一資料來源是 data/*.json，本檔不做任何硬寫。
// 啟動時的資料驗證見 validateData()（docs/04 §4）。
import elementsJson from '../../data/elements.json';
import recipesJson from '../../data/recipes.json';
import rulesJson from '../../data/rules.json';

export interface ElementDef {
  id: string;
  name: string;
  glyph: string;
  color: string;
  text_color: string;
  tier: 'base' | 'derived';
  depth: number;
  composition: string[];
  is_terminal: boolean;
}

export interface RecipeDef {
  a: string;
  b: string;
  result: string;
  level: string;
  canonical: boolean;
}

export const ELEMENTS: ElementDef[] = elementsJson.elements as ElementDef[];
export const RECIPES: RecipeDef[] = recipesJson.recipes;
export const BASE_IDS: string[] = ELEMENTS.filter((e) => e.tier === 'base').map((e) => e.id);
export const CYCLE: string[] = rulesJson.eco_cycle.order;

export interface SensingShape {
  label: string;
  offsets: number[][] | 'row_and_column';
}
export const SENSING: Record<string, SensingShape> = rulesJson.sensing_shapes as unknown as Record<
  string,
  SensingShape
>;

const byId = new Map(ELEMENTS.map((e) => [e.id, e]));
const reaction = new Map<string, string>();
const firstRecipe = new Map<string, RecipeDef>();

for (const r of RECIPES) {
  const k = `${r.a}+${r.b}`;
  if (reaction.has(k)) throw new Error(`data/recipes.json 有重複配方：${k}`);
  reaction.set(k, r.result);
  reaction.set(`${r.b}+${r.a}`, r.result);
  if (!firstRecipe.has(r.result)) firstRecipe.set(r.result, r);
}

export function el(id: string): ElementDef {
  const d = byId.get(id);
  if (!d) throw new Error(`未知元素 id：${id}`);
  return d;
}

export function has(id: string): boolean {
  return byId.has(id);
}

/** 兩元素反應；沒有配方回 null（相衝或未知） */
export function react(a: string, b: string): string | null {
  return reaction.get(`${a}+${b}`) ?? null;
}

/** 成分（以第一條配方遞迴拆解）；基本元素為 [id] */
export function composition(id: string): string[] {
  const d = el(id);
  if (d.tier === 'base') return [id];
  const fr = firstRecipe.get(id);
  if (!fr) throw new Error(`${d.name}（${id}）是合成元素但沒有任何配方`);
  return [...composition(fr.a), ...composition(fr.b)];
}

export function isTerminal(id: string): boolean {
  return el(id).is_terminal;
}

export function depth(id: string): number {
  return el(id).depth;
}

/** 生態循環往前一步（模 5），限基本元素 */
export function cycleNext(id: string): string {
  const i = CYCLE.indexOf(id);
  if (i < 0) throw new Error(`cycleNext 只用於基本元素：${id}`);
  return CYCLE[(i + 1) % CYCLE.length];
}

export function cyclePrev(id: string): string {
  const i = CYCLE.indexOf(id);
  if (i < 0) throw new Error(`cyclePrev 只用於基本元素：${id}`);
  return CYCLE[(i + CYCLE.length - 1) % CYCLE.length];
}

/** 相生：循環上相鄰的兩個不同基本元素 */
export function isGeneratePair(a: string, b: string): boolean {
  return a !== b && (cycleNext(a) === b || cycleNext(b) === a);
}

/** 相衝：不相鄰且不同的兩個基本元素 */
export function isClashPair(a: string, b: string): boolean {
  return a !== b && !isGeneratePair(a, b);
}

/**
 * 資料完整性驗證（docs/08 §1「資料」層級）。回傳問題清單，空陣列＝通過。
 * 檢查：配方元素存在、成分可遞迴展開且與 elements.json 一致、末端清單一致、循環是 5 個基本元素、無重複配方。
 */
export function validateData(): string[] {
  const problems: string[] = [];
  for (const r of RECIPES) {
    for (const id of [r.a, r.b, r.result]) {
      if (!byId.has(id)) problems.push(`配方 ${r.a}＋${r.b}＝${r.result} 引用了不存在的元素 ${id}`);
    }
  }
  for (const e of ELEMENTS) {
    if (e.tier === 'base') {
      if (e.composition.length !== 1 || e.composition[0] !== e.id) {
        problems.push(`基本元素 ${e.name} 的成分應為 [${e.id}]`);
      }
    } else {
      const fr = firstRecipe.get(e.id);
      if (!fr) {
        problems.push(`合成元素 ${e.name}（${e.id}）沒有任何配方`);
        continue;
      }
      let c: string[] = [];
      try {
        c = composition(e.id);
      } catch (err) {
        problems.push(`${e.name} 成分展開失敗：${(err as Error).message}`);
        continue;
      }
      if (c.join(',') !== e.composition.join(',')) {
        problems.push(`${e.name} 的成分欄位與第一條配方展開不一致`);
      }
      if (c.some((id) => !byId.get(id) || byId.get(id)!.tier !== 'base')) {
        problems.push(`${e.name} 的成分含有非基本元素`);
      }
    }
  }
  const terminalInData = new Set(rulesJson.terminal_elements);
  const terminalInElements = new Set(ELEMENTS.filter((e) => e.is_terminal).map((e) => e.id));
  for (const id of terminalInElements) {
    if (!terminalInData.has(id)) problems.push(`rules.json 的末端清單缺 ${id}`);
    for (const r of RECIPES) {
      if (r.a === id || r.b === id) problems.push(`末端元素 ${id} 仍出現在配方 ${r.a}＋${r.b} 中`);
    }
  }
  for (const id of terminalInData) {
    if (!terminalInElements.has(id)) problems.push(`rules.json 末端清單多了非末端元素 ${id}`);
  }
  if (CYCLE.length !== 5 || new Set(CYCLE).size !== 5 || CYCLE.some((id) => byId.get(id)?.tier !== 'base')) {
    problems.push('rules.json 的 eco_cycle.order 應為 5 個相異基本元素');
  }
  for (const [id, shape] of Object.entries(SENSING)) {
    if (!byId.has(id)) problems.push(`感應範圍定了不存在的元素 ${id}`);
    if (shape.offsets !== 'row_and_column') {
      if (!Array.isArray(shape.offsets) || shape.offsets.some((o) => o.length !== 2)) {
        problems.push(`${id} 的感應範圍 offsets 應為 [row, col] 序列或 "row_and_column"`);
      }
    }
  }
  return problems;
}
