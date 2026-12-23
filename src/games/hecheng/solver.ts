// 五元合成——求解器：BFS 找「從起始背包做出目標」的最短合成序列。
// 用途：①驗證手作關卡可解（verify）②提示的下一步（hint）③單元測試自動解關。
import { ELEMENTS, RECIPES, react } from '../../core/elements';

export interface SolveStep {
  a: string;
  b: string;
  result: string;
}

function invKey(inv: Record<string, number>): string {
  return Object.keys(inv)
    .filter((k) => inv[k] > 0)
    .sort()
    .map((k) => `${k}:${inv[k]}`)
    .join(',');
}

const MAX_STATES = 20000;

/** 最短合成序列；無解回 null */
export function solve(inv: Record<string, number>, target: string): SolveStep[] | null {
  const start = { ...inv };
  if ((start[target] ?? 0) > 0) return [];
  const prev = new Map<string, { key: string; step: SolveStep } | null>();
  const queue: Record<string, number>[] = [start];
  prev.set(invKey(start), null);
  while (queue.length) {
    const cur = queue.shift()!;
    const curKey = invKey(cur);
    const ids = Object.keys(cur).filter((x) => cur[x] > 0);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i; j < ids.length; j++) {
        if (i === j && cur[ids[i]] < 2) continue;
        const r = react(ids[i], ids[j]);
        if (!r) continue;
        const next = { ...cur };
        next[ids[i]]--;
        next[ids[j]]--;
        next[r] = (next[r] ?? 0) + 1;
        const nk = invKey(next);
        if (prev.has(nk)) continue;
        prev.set(nk, { key: curKey, step: { a: ids[i], b: ids[j], result: r } });
        if (next[target] > 0) {
          // 回溯路徑
          const path: SolveStep[] = [];
          let k: string = nk;
          while (k !== invKey(start)) {
            const p = prev.get(k)!;
            path.unshift(p.step);
            k = p.key;
          }
          return path;
        }
        if (prev.size < MAX_STATES) queue.push(next);
      }
    }
  }
  return null;
}

/** 圖鑑推導：從基本元素出發（無限使用），可發現的全集（自由實驗模式的驗證） */
export function reachableFromBase(): Set<string> {
  const found = new Set(ELEMENTS.filter((e) => e.tier === 'base').map((e) => e.id));
  let changed = true;
  while (changed) {
    changed = false;
    for (const r of RECIPES) {
      if (!found.has(r.result) && found.has(r.a) && found.has(r.b)) {
        found.add(r.result);
        changed = true;
      }
    }
  }
  return found;
}
