// 種子亂數（C-03）：所有生成器唯一的亂數來源（mulberry32）。
// 生成器內不得使用 Math.random()（docs/04 §4）；Math.random 只用於「產生新種子」。
// 演算法與原型完全相同，同種子＝同序列（跨平台可重現）。

export interface Rng {
  f(): number;
  int(lo: number, hi: number): number;
  pick<T>(arr: readonly T[]): T;
  shuf<T>(arr: readonly T[]): T[];
}

export function mulberry32(seedNum: number): () => number {
  let a = seedNum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedToNum(seed: string): number {
  return Number.parseInt(seed, 36) >>> 0;
}

/** 由原種子派生子種子（docs/05 §2：失敗換子種子，結果仍由原種子決定） */
export function deriveNum(seedNum: number, attempt: number): number {
  return (seedNum + Math.imul(attempt + 1, 0x9e3779b1)) >>> 0;
}

export function makeRng(seedNum: number): Rng {
  const f = mulberry32(seedNum);
  return {
    f,
    int: (lo, hi) => lo + Math.floor(f() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(f() * arr.length)],
    shuf: (arr) => {
      const b = [...arr];
      for (let i = b.length - 1; i > 0; i--) {
        const j = Math.floor(f() * (i + 1));
        [b[i], b[j]] = [b[j], b[i]];
      }
      return b;
    },
  };
}

/** 依種子字串建立亂數（行為等同原型 rng(parseInt(seed,36))） */
export function rngFromSeed(seed: string): Rng {
  return makeRng(seedToNum(seed));
}

/** 產生新的隨機種子字串（base36） */
export function randomSeed(): string {
  return (Math.floor(Math.random() * 4294967296) >>> 0).toString(36);
}

/** 穩定字串雜湊（FNV-1a 32bit），迴歸測試用 */
export function hashString(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
