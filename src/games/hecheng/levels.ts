// 五元合成——手作關卡資料（規格 docs/games/01-hecheng.md；與原型一致）。
// 注意：這裡只有「起始元素數量＋目標＋提示」等關卡內容；配方一律來自 data/。

export interface HandLevel {
  name: string;
  intro: string;
  inv: Record<string, number>;
  target: string;
  hint: string;
}

export const LEVELS: HandLevel[] = [
  {
    name: '第一朵雲',
    intro: '太陽照在海面上，會發生什麼事？先點太陽，再點海洋。',
    inv: { sun: 1, sea: 1 },
    target: 'cloud',
    hint: '太陽＋海洋：陽光讓海水蒸發，變成雲。',
  },
  {
    name: '雨後',
    intro: '三個元素只能合一次。哪一對會出現彩虹？',
    inv: { sun: 1, rain: 1, earth: 1 },
    target: 'rainbow',
    hint: '彩虹出現在出太陽又下雨的時候。',
  },
  {
    name: '雪山',
    intro: '雪需要兩樣東西，而它們都還不存在。',
    inv: { sun: 1, sea: 1, forest: 1, earth: 1 },
    target: 'snow',
    hint: '雪＝雲＋山。雲從海洋來，山由森林和大地堆成。',
  },
  {
    name: '沙漠中的水',
    intro: '在乾燥的地方找到一片綠洲。',
    inv: { rain: 2, sun: 1, earth: 1 },
    target: 'oasis',
    hint: '綠洲＝河流＋沙漠。兩場雨會匯成河流。',
  },
  {
    name: '蝴蝶',
    intro: '太陽有兩個，別一次用光。',
    inv: { sun: 2, rain: 1, forest: 1 },
    target: 'butterfly',
    hint: '蝴蝶＝彩虹＋花。兩個太陽各分給雨和森林。',
  },
  {
    name: '森林的重生',
    intro: '有時候要先失去，才會有新的開始。',
    inv: { sun: 2, forest: 1, rain: 1 },
    target: 'sprout',
    hint: '太陽＋太陽＝火，火＋森林＝灰燼，灰燼＋雨＝新芽。',
  },
];

/** 自由實驗模式的 tier 代號 */
export const SANDBOX = 'sandbox';
