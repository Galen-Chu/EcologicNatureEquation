// 五元矩陣——手作題目資料（規格 docs/games/02-juzhen.md；與原型一致，8 題由淺入深）。
// 注意：第 1、7 題（recipe）的正解由 data/ 配方推導（見 rules.answerOf），不在這裡硬寫；
// 其他題的正解是手作題目的一部分（規格：人工驗算）。wrong＝誘答選項。

export interface Question {
  rule: string;
  hint: string;
  explain: string;
  /** 9 格；每格是元素 id 的多重集；第 9 格（索引 8）恆為 null＝問號 */
  grid: (string[] | null)[];
  /** true＝正解由配方推導（第一列、第二列是「a＋b＝c」算式） */
  recipe?: boolean;
  /** 非 recipe 題的手作正解（元素 id 多重集） */
  answer?: string[];
  /** 誘答選項 */
  wrong: string[][];
}

const r = (id: string, n: number): string[] => Array(n).fill(id);
const s = (a: string[]): string[][] => a.map((x) => [x]);

export const QUESTIONS: Question[] = [
  {
    rule: '合成規則',
    hint: '把每一列當成一條算式來看。',
    explain: '每一列都是「第一格＋第二格＝第三格」，用的就是合成遊戲的配方。太陽＋雨＝彩虹。',
    grid: [...s(['sun', 'sea', 'cloud', 'rain', 'earth', 'mud', 'sun', 'rain']), null],
    recipe: true,
    wrong: s(['cloud', 'river', 'fire']),
  },
  {
    rule: '數量遞增',
    hint: '數一數每一格有幾個，再比較每一列的第一格。',
    explain: '每格比前一格多一個，而且每一列的起點比上一列多一。第三列是 3、4、5。',
    grid: [r('sun', 1), r('sun', 2), r('sun', 3), r('sea', 2), r('sea', 3), r('sea', 4), r('earth', 3), r('earth', 4), null],
    answer: r('earth', 5),
    wrong: [r('earth', 4), r('sea', 5), r('earth', 6)],
  },
  {
    rule: '不重複排列',
    hint: '看看每一列、每一行各有哪些元素。',
    explain: '每一列、每一行都剛好出現太陽、雨、森林各一次，就像數獨。最後一列已經有森林和太陽，缺的是雨。',
    grid: [...s(['sun', 'rain', 'forest', 'rain', 'forest', 'sun', 'forest', 'sun']), null],
    answer: ['rain'],
    wrong: s(['sun', 'forest', 'earth']),
  },
  {
    rule: '生態循環',
    hint: '把第二列和第一列對齊，是不是整排往左挪了一格？',
    explain: '五個元素排成一條循環：太陽照海、海化為雨、雨落大地、大地長出森林。每一列都往後走一步，所以接在大地後面的是森林。',
    grid: [...s(['sun', 'sea', 'rain', 'sea', 'rain', 'earth', 'rain', 'earth']), null],
    answer: ['forest'],
    wrong: s(['sun', 'sea', 'earth']),
  },
  {
    rule: '疊加',
    hint: '第三格裡的東西，在前兩格都找得到。',
    explain: '第三格是前兩格疊在一起的結果。大地和太陽，加上雨，三個都留著。',
    grid: [['sun'], ['rain'], ['sun', 'rain'], ['forest'], ['sea'], ['forest', 'sea'], ['earth', 'sun'], ['rain'], null],
    answer: ['earth', 'sun', 'rain'],
    wrong: [['earth', 'rain'], ['sun', 'rain'], ['earth', 'sun']],
  },
  {
    rule: '抵消',
    hint: '比較前兩格，哪些元素在第三格不見了？',
    explain: '兩格都有的元素會互相抵消，只出現一次的才留下來。森林兩格都有，所以消失，剩下太陽、海洋和雨。',
    grid: [['sun', 'rain'], ['rain', 'sea'], ['sun', 'sea'], ['forest', 'earth'], ['earth'], ['forest'], ['sun', 'forest', 'sea'], ['forest', 'rain'], null],
    answer: ['sun', 'sea', 'rain'],
    wrong: [['sun', 'forest', 'sea', 'rain'], ['forest'], ['sun', 'sea']],
  },
  {
    rule: '二階合成',
    hint: '第一列和第二列的答案，在第三列又出現了。',
    explain: '規則和第 1 題一樣，但第三列用的是合成出來的元素。雲＋山＝雪，要記得配方才解得開。',
    grid: [...s(['sun', 'sea', 'cloud', 'forest', 'earth', 'mountain', 'cloud', 'mountain']), null],
    recipe: true,
    wrong: s(['thunder', 'river', 'rain']),
  },
  {
    rule: '雙重規則',
    hint: '把「是哪種元素」和「有幾個」分開來看。',
    explain: '兩條規則同時成立：元素的種類像數獨一樣每列不重複，數量則由每一行決定（1、2、3）。所以是 3 個雨。',
    grid: [r('sun', 1), r('rain', 2), r('forest', 3), r('rain', 1), r('forest', 2), r('sun', 3), r('forest', 1), r('sun', 2), null],
    answer: r('rain', 3),
    wrong: [r('rain', 2), r('sun', 3), r('forest', 3), r('rain', 1)],
  },
];

/** 唯一難度：固定 8 題 */
export const TIER = 'main';
