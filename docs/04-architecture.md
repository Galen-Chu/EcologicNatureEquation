# 04 技術架構

平台尚未定案（SA 待決事項 D-1）。以下以 **Web（TypeScript）** 為主要建議，因為 20 款原型都是 Web，可直接移植；最後附 Unity 的對應方式。

## 1. 建議技術選型（Web）

| 層 | 建議 | 理由 |
|---|---|---|
| 語言 | TypeScript | 規則與生成器邏輯多，型別能減少錯誤 |
| 打包 | Vite | 快、設定少，支援多頁面（每款遊戲一個進入點） |
| 畫面 | 原生 DOM＋CSS（格子類）、SVG（線條類），必要時 Canvas | 原型已證明足夠；無需大型框架 |
| 狀態 | 每款遊戲一個純函式 reducer：`(state, action) => state` | 方便復原、重播、測試 |
| 背景運算 | Web Worker | 推石、復育等重度搜尋不卡畫面 |
| 測試 | Vitest（邏輯）、Playwright（瀏覽器實玩） | 原型的測試都用 Playwright 跑過 |
| 上架 | 靜態網站（Vercel／GitHub Pages）；之後可用 Capacitor 包成 App | |

## 2. 專案結構（建議）

```
src/
├─ core/
│  ├─ elements.ts      // 載入 data/*.json，提供 react / comp / isTerminal / cycle
│  ├─ rng.ts           // mulberry32，種子字串 ⇄ 數字
│  ├─ storage.ts       // 包裝 localStorage，失敗時安全退回
│  ├─ input.ts         // 點擊、拖曳、長按、滑動、鍵盤
│  ├─ hint.ts          // 提示介面
│  └─ ui/              // ElementToken、Grid、Tray、Segmented、Dialog、StarRating
├─ games/
│  ├─ hecheng/         // 每款一個資料夾
│  │  ├─ rules.ts      // 純邏輯：state、actions、勝負判定
│  │  ├─ generator.ts  // generate(tier, seed) => Level
│  │  ├─ solver.ts     // 驗證、提示所需的求解器
│  │  ├─ view.ts       // 畫面
│  │  └─ spec.test.ts  // 邏輯測試＋批次生成驗證
│  └─ …（共 20 款）
├─ pages/              // 每款一個 HTML 進入點
└─ data/               // 直接引用 dev kit 的 data/*.json
```

## 3. 每款遊戲必須實作的介面

```ts
interface GameModule<Level, State, Action> {
  key: string;                       // 'xingzhen'
  generatorVersion: number;          // 演算法變更時遞增
  tiers: Tier[];                     // ['l','m','h'] 或自訂
  generate(tier: Tier, seed: string): Level;     // 必須保證可解
  verify(level: Level): VerifyResult;           // 可解／唯一解檢查，供批次測試
  init(level: Level): State;
  step(state: State, action: Action): State;     // 純函式
  status(state: State): 'playing' | 'won' | 'stuck';
  hint(state: State): { action: Action; reason: string } | null;
  score?(state: State): Score;
}
```

## 4. 共用模組重點

- **elements.ts**：啟動時驗證資料完整性（每條配方的元素都存在、成分可以遞迴展開、末端清單與配方一致）
- **rng.ts**：所有生成器只能用這個亂數，不得使用 `Math.random()`，否則無法重現
- **storage.ts**：鍵名 `five.{gameKey}.v1`；讀寫都包 try/catch
- **ui/ElementToken**：所有元素顯示都經過它，確保顏色、字、無障礙標籤一致

## 5. 效能預算

| 項目 | 目標 |
|---|---|
| 單關生成（一般） | < 200 ms |
| 單關生成（推石高階、復育高階） | 在 Worker 中執行；預先生成下一關，使用者感知等待 < 1 s |
| 互動回應 | < 50 ms |
| 單款遊戲首屏載入 | < 150 KB（不含字型） |

## 6. 原型移植對照

| 原型做法 | 正式版建議 |
|---|---|
| 單檔 HTML、內嵌 CSS 與 JS | 拆成 core＋game 模組 |
| 每款複製一份 E／RAW 常數 | 改讀 `data/*.json` |
| `innerHTML` 整片重繪 | 可保留（格子小），或改為局部更新 |
| 部分原型用 `localStorage` 直接讀寫 | 改用 storage.ts |
| 推石的 Worker 由函式字串建立 | 改為正式的 Worker 檔案 |

各原型的演算法（求解器、生成器）可以直接搬移，它們都已經過測試。`tools/` 內有 15～20 款的建置腳本與合流的核心程式，可作為參考。

## 7. 若選擇 Unity

- `data/*.json` 以 ScriptableObject 或 JSON 載入
- 規則、生成器、求解器寫成不依賴 MonoBehaviour 的純 C# 類別，方便單元測試
- 亂數改用自製的 mulberry32 移植版（不要用 UnityEngine.Random），確保與 Web 版種子結果一致
- 格子類遊戲用 UI Toolkit 或 Tilemap；線條類用 LineRenderer
