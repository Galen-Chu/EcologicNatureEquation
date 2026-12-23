// 五元復育——學習路線 14 關（手作規格＋固定種子）與隨機難度規格（自原型移植）。
import type { Rng } from '../../core/rng';

export interface FuyuSpec {
  n: number;
  rock: [number, number];
  sea: number;
  ice?: number;
  wood?: number;
  nest?: number;
  tools: Partial<Record<'sun' | 'rain' | 'earth' | 'sea', [number, number] | null>>;
  tgt: number;
  spread?: boolean;
  need?: string[];
}

export const TOOLS = ['sun', 'rain', 'earth', 'sea'] as const;

export interface PathLevel {
  name: string;
  intro: string;
  spec: FuyuSpec;
  seed: string;
}

export const PATH: PathLevel[] = [
  { name: '第一片森林', intro: '太陽照亮整行整列，雨濕潤十字形的五格。<b>有光又有水</b>的荒地會長成森林。', spec: { n: 5, rock: [2, 3], sea: 0, tools: { sun: [1, 1], rain: [1, 1] }, tgt: 2 }, seed: 'a1' },
  { name: '別曬成沙漠', intro: '被照到卻沒有水的荒地會變成沙漠。這次陽光照得比較廣，雨要放在對的地方。', spec: { n: 5, rock: [1, 2], sea: 0, tools: { sun: [1, 1], rain: [2, 2] }, tgt: 2 }, seed: 'a2' },
  { name: '海邊的濕氣', intro: '<b>海洋會濕潤周圍八格</b>，比雨的範圍大。善用海邊的濕氣，可以少用一些雨。', spec: { n: 5, rock: [2, 3], sea: 3, tools: { sun: [1, 1], rain: [1, 1] }, tgt: 2 }, seed: 'a3' },
  { name: '森林會擴散', intro: '只有水沒有光的地方會變成泥土，<b>森林會一路長進相連的泥土</b>。目標在光照不到的地方。', spec: { n: 6, rock: [3, 4], sea: 3, tools: { sun: [1, 1], rain: [2, 3] }, tgt: 3, spread: true }, seed: 'a4' },
  { name: '大地擋光', intro: '新工具<b>大地</b>：放下會隆起成山，擋住太陽的光。不想被照到的地方，就用山擋起來。', spec: { n: 6, rock: [2, 3], sea: 2, tools: { sun: [1, 1], rain: [1, 2], earth: [1, 1] }, tgt: 2, need: ['earth'] }, seed: 'a5' },
  { name: '兩座山', intro: '這次有兩個太陽，光線交錯。兩座山都要放在關鍵的位置。', spec: { n: 6, rock: [2, 3], sea: 2, tools: { sun: [2, 2], rain: [2, 2], earth: [2, 2] }, tgt: 3, need: ['earth'] }, seed: 'a6' },
  { name: '自己造海', intro: '新工具<b>海洋</b>：可以放在荒地上，濕潤周圍八格。海洋那一格本身不會長森林。', spec: { n: 6, rock: [3, 4], sea: 0, tools: { sun: [1, 2], rain: [0, 1], sea: [1, 1] }, tgt: 3, need: ['sea'] }, seed: 'a7' },
  { name: '冰晶折光', intro: '新地形<b>冰晶</b>：光照到冰晶會轉 90 度，方向跟著斜線走。目標要靠折過來的光才照得到。', spec: { n: 6, rock: [2, 3], sea: 2, ice: 2, tools: { sun: [1, 1], rain: [1, 2] }, tgt: 2, need: ['ice'] }, seed: 'a8' },
  { name: '光的迷宮', intro: '三塊冰晶把光線折來折去。先在腦中畫出光的路線再放雨。', spec: { n: 7, rock: [3, 4], sea: 2, ice: 3, tools: { sun: [1, 2], rain: [2, 3] }, tgt: 3, need: ['ice'] }, seed: 'a9' },
  { name: '枯木會起火', intro: '新地形<b>枯木</b>：被太陽照到又是乾的，就會起火，還會一路燒掉相連的森林。照得到的枯木要先弄濕。', spec: { n: 6, rock: [2, 3], sea: 2, wood: 2, tools: { sun: [1, 1], rain: [2, 2] }, tgt: 2, need: ['wood'] }, seed: 'a10' },
  { name: '動物的棲地', intro: '新地形<b>棲地</b>：動物住的地方不能被陽光照到。用山替牠們擋光。', spec: { n: 6, rock: [2, 3], sea: 2, nest: 2, tools: { sun: [1, 2], rain: [1, 2], earth: [1, 1] }, tgt: 2, need: ['nest', 'earth'] }, seed: 'a11' },
  { name: '綜合：海岸', intro: '海洋、大地和冰晶都會用到。', spec: { n: 7, rock: [3, 4], sea: 3, ice: 2, tools: { sun: [2, 2], rain: [1, 2], earth: [1, 1], sea: [0, 1] }, tgt: 3, need: ['ice', 'earth'] }, seed: 'a12' },
  { name: '綜合：乾林', intro: '枯木和棲地同時出現，光要照對地方，也要避開該避開的地方。', spec: { n: 7, rock: [3, 4], sea: 2, wood: 2, nest: 1, tools: { sun: [2, 2], rain: [2, 3], earth: [1, 1] }, tgt: 3, need: ['wood'] }, seed: 'a13' },
  { name: '畢業考', intro: '所有規則都上場，至少一個目標要靠森林擴散。', spec: { n: 7, rock: [3, 5], sea: 3, ice: 2, wood: 1, nest: 1, tools: { sun: [2, 3], rain: [2, 3], earth: [1, 1], sea: [0, 1] }, tgt: 4, spread: true, need: ['ice'] }, seed: 'a14' },
];

/** 隨機難度的規格（正式版：由種子決定，可重現——原型用 Date.now()） */
export function randomSpec(tier: 'l' | 'm' | 'h', R: Rng): FuyuSpec {
  if (tier === 'l') {
    return { n: 5, rock: [2, 3], sea: R.int(0, 3), tools: { sun: [1, 1], rain: [1, 2] }, tgt: 2 };
  }
  if (tier === 'm') {
    const k = R.pick(['earth', 'sea', 'ice', 'wood']);
    return {
      n: 6,
      rock: [2, 4],
      sea: R.int(2, 3),
      ice: k === 'ice' ? 2 : 0,
      wood: k === 'wood' ? 2 : 0,
      tools: { sun: [1, 2], rain: [1, 3], earth: k === 'earth' ? [1, 1] : null, sea: k === 'sea' ? [1, 1] : null },
      tgt: 3,
      need: [k],
    };
  }
  const ks = R.shuf(['earth', 'sea', 'ice', 'wood', 'nest']).slice(0, 2);
  if (ks.includes('nest') && !ks.includes('earth')) ks[ks.indexOf('nest')] = 'earth';
  if (ks.includes('ice') && ks.includes('wood')) ks[ks.indexOf('wood')] = 'earth';
  return {
    n: 7,
    rock: [3, 5],
    sea: R.int(2, 3),
    ice: ks.includes('ice') ? 2 : 0,
    wood: ks.includes('wood') ? 2 : 0,
    nest: ks.includes('nest') ? 1 : 0,
    tools: { sun: [2, 3], rain: [2, 3], earth: ks.includes('earth') || ks.includes('nest') ? [1, 2] : null, sea: ks.includes('sea') ? [1, 1] : null },
    tgt: 3,
    spread: true,
    need: ks,
  };
}
