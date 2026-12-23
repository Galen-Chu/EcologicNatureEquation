// 五元復育——一季的模擬（自原型 simulate/judge 移植）。
// 照光→濕潤→變化→森林擴散→火勢；冰晶折光；棲地不可被照。
import { BARE, ICEA, ICEB, NEST, ROCK, SEA, WOOD, nb4, nb8 } from './terrain';

export type Place = Map<number, string>; // 格 → 'sun'|'rain'|'earth'|'sea'

export interface Season {
  lit: boolean[];
  wet: boolean[];
  res: (string | null)[];
  waves: number[][];
  burns: number[][];
  fin: (string | null)[];
  viaIce: boolean[];
  usedIce: boolean;
  litWood: boolean;
  scared: number;
  desert: number;
  fire: number;
  ash: number;
}

export function simulate(n: number, ter: number[], place: Place): Season {
  const N2 = n * n;
  const lit = Array<boolean>(N2).fill(false);
  const viaIce = Array<boolean>(N2).fill(false);
  const wet = Array<boolean>(N2).fill(false);
  let usedIce = false;
  const blocks = (i: number) => ter[i] === ROCK || place.get(i) === 'earth';
  for (const [i, t] of place)
    if (t === 'sun') {
      lit[i] = true;
      for (const [dr0, dc0] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ] as [number, number][]) {
        let r = Math.floor(i / n);
        let c = i % n;
        let dr = dr0;
        let dc = dc0;
        let bent = false;
        for (let k = 0; k < 4 * N2; k++) {
          r += dr;
          c += dc;
          if (r < 0 || r >= n || c < 0 || c >= n) break;
          const j = r * n + c;
          if (blocks(j)) break;
          lit[j] = true;
          if (bent) viaIce[j] = true;
          if (ter[j] === ICEA) {
            [dr, dc] = [-dc, -dr];
            bent = true;
            usedIce = true;
          } else if (ter[j] === ICEB) {
            [dr, dc] = [dc, dr];
            bent = true;
            usedIce = true;
          }
        }
      }
    }
  for (let i = 0; i < N2; i++) {
    const p = place.get(i);
    if (p === 'rain') {
      wet[i] = true;
      for (const j of nb4(n, i)) if (ter[j] !== ROCK) wet[j] = true;
    }
    if (ter[i] === SEA || p === 'sea') for (const j of nb8(n, i)) if (ter[j] !== ROCK) wet[j] = true;
  }
  const res: (string | null)[] = Array<string | null>(N2).fill(null);
  let litWood = false;
  let scared = 0;
  for (let i = 0; i < N2; i++) {
    const t = ter[i];
    const p = place.get(i);
    if (t === BARE && (!p || p === 'rain')) {
      res[i] = lit[i] && wet[i] ? 'forest' : lit[i] ? 'desert' : wet[i] ? 'mud' : null;
    } else if (t === WOOD && lit[i]) {
      if (wet[i]) litWood = true;
      else res[i] = 'fire';
    } else if (t === NEST && lit[i]) {
      res[i] = 'scare';
      scared++;
    }
  }
  const fin = [...res];
  const waves: number[][] = [];
  let front = res.map((v, i) => (v === 'forest' ? i : -1)).filter((i) => i >= 0);
  while (front.length) {
    const nx: number[] = [];
    for (const i of front)
      for (const j of nb4(n, i))
        if (fin[j] === 'mud') {
          fin[j] = 'forest';
          nx.push(j);
        }
    if (nx.length) waves.push(nx);
    front = nx;
  }
  const burns: number[][] = [];
  front = fin.map((v, i) => (v === 'fire' ? i : -1)).filter((i) => i >= 0);
  while (front.length) {
    const nx: number[] = [];
    for (const i of front)
      for (const j of nb4(n, i))
        if (fin[j] === 'forest') {
          fin[j] = 'ash';
          nx.push(j);
        }
    if (nx.length) burns.push(nx);
    front = nx;
  }
  return {
    lit,
    wet,
    res,
    waves,
    burns,
    fin,
    viaIce,
    usedIce,
    litWood,
    scared,
    desert: fin.filter((v) => v === 'desert').length,
    fire: fin.filter((v) => v === 'fire').length,
    ash: fin.filter((v) => v === 'ash').length,
  };
}

export interface Board {
  n: number;
  ter: number[];
  tgt: number[];
}

export interface Judgement {
  ok: boolean;
  miss: number;
  S: Season;
}

export function judge(G: Board, place: Place): Judgement {
  const S = simulate(G.n, G.ter, place);
  const miss = G.tgt.filter((i) => S.fin[i] !== 'forest').length;
  return { ok: !miss && !S.desert && !S.fire && !S.scared, miss, S };
}

/** 棲地必要性：拿掉某座山會有棲地被照到 */
export function nestMatters(n: number, ter: number[], place: Place): boolean {
  for (const [i, t] of place)
    if (t === 'earth') {
      const p2 = new Map(place);
      p2.delete(i);
      if (simulate(n, ter, p2).scared) return true;
    }
  return false;
}
