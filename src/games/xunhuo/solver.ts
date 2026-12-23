// 五元尋火——邏輯求解器（自原型移植，四段推理：單一約束、子集差、重疊、全域數量）。
// 只用人類會用的推理；回傳「一格結論＋依據線索」或 null（推不下去）。
import type { Level } from './rules';
import { area } from './rules';

export interface Deduction {
  cell: number;
  fire: boolean;
  /** 依據的線索格（空＝全域數量推理） */
  src: number[];
}

interface Con {
  src: number;
  U: number[];
  need: number;
}

export function deduce(B: Level, st: number[]): Deduction | null {
  const { n, el, num, total } = B;
  const cons: Con[] = [];
  for (let i = 0; i < n * n; i++) {
    if (st[i] !== 1) continue;
    const a = area(n, el[i], i);
    const U = a.filter((j) => st[j] === 0);
    if (!U.length) continue;
    cons.push({ src: i, U, need: num[i] - a.filter((j) => st[j] === 2).length });
  }
  // ① 單一約束
  for (const k of cons) {
    if (k.need === 0) return { cell: k.U[0], fire: false, src: [k.src] };
    if (k.need === k.U.length) return { cell: k.U[0], fire: true, src: [k.src] };
  }
  // ② 子集差
  for (const a of cons)
    for (const b of cons) {
      if (a === b || a.U.length >= b.U.length) continue;
      const sa = new Set(a.U);
      if (!a.U.every((x) => b.U.includes(x))) continue;
      const diff = b.U.filter((x) => !sa.has(x));
      const d = b.need - a.need;
      if (d === 0) return { cell: diff[0], fire: false, src: [a.src, b.src] };
      if (d === diff.length) return { cell: diff[0], fire: true, src: [a.src, b.src] };
    }
  // ③ 重疊推理
  for (const a of cons)
    for (const b of cons) {
      if (a === b) continue;
      const inter = a.U.filter((x) => b.U.includes(x));
      if (!inter.length) continue;
      const aOut = a.U.filter((x) => !inter.includes(x));
      const bOut = b.U.filter((x) => !inter.includes(x));
      const minIn = Math.max(0, a.need - aOut.length);
      const maxIn = Math.min(inter.length, b.need);
      if (minIn === b.need && bOut.length) return { cell: bOut[0], fire: false, src: [a.src, b.src] };
      if (maxIn <= a.need - aOut.length && aOut.length && a.need - maxIn === aOut.length)
        return { cell: aOut[0], fire: true, src: [a.src, b.src] };
    }
  // ④ 全域火種數
  const unk = st.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  const left = total - st.filter((v) => v === 2).length;
  if (unk.length && left === 0) return { cell: unk[0], fire: false, src: [] };
  if (unk.length && left === unk.length) return { cell: unk[0], fire: true, src: [] };
  return null;
}

/** 從 st 出發推理到底（就地修改並回傳） */
export function runSolver(B: Level, st: number[]): number[] {
  for (let k = 0; k < B.n * B.n * 2; k++) {
    const d = deduce(B, st);
    if (!d) break;
    st[d.cell] = d.fire ? 2 : 1;
  }
  return st;
}
