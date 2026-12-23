# CLAUDE.md

這個檔案是給 Claude（Claude Code 等開發 Agent）的專案說明，每次工作開始時會自動載入。完整守則在 `AGENTS.md`，本檔列出最重要的部分。

## 專案是什麼

「五元」益智解謎小遊戲合集：以太陽、雨、森林、大地、海洋五種元素為核心，共 20 款**各自獨立**的小遊戲，共用同一套元素、配方與規則資料。原型（`prototypes/`）已全部可遊玩；本 repo 同時開發正式版（`src/`＋`pages/`，TypeScript＋Vite）。

## 先讀哪些檔案

1. `AGENTS.md`：工作守則（必讀）
2. `docs/02-core-design.md`：元素系統，所有遊戲的基礎
3. `docs/01-SA-system-analysis.md`：需求、架構、資料模型、驗收、待決事項
4. 要做哪一款，就讀 `docs/games/NN-*.md`，並用瀏覽器打開 `prototypes/NN-*/index.html` 實際玩一次

## 資料夾

| 路徑 | 內容 |
|---|---|
| `data/` | 唯一的元素與配方來源：`elements.json`、`recipes.json`、`rules.json`、`games.json` |
| `src/core/` | 共用核心：`elements`（react／comp／cycle 查詢與資料驗證）、`rng`（mulberry32）、`storage`、`input`、`game`（GameModule 介面與批次驗證） |
| `src/core/ui/` | ElementToken、Segmented、遊戲外殼（Shell）、主題 |
| `src/games/{key}/` | 每款一個資料夾：`rules`／`solver`／`generator`／`module`／`view`／`spec.test` |
| `pages/` | 每款遊戲一個 HTML 進入點（新增遊戲要同步 `vite.config.ts` 的 input） |
| `e2e/` | Playwright 實玩測試 |
| `docs/` | SA、設計核心、目錄、架構、生成、美術、排程、測試、發想池、優化清單 |
| `docs/games/` | 20 款規格，檔名 `NN-拼音代號.md` |
| `prototypes/` | 20 款原型（規則有疑義時以原型的實際行為為準） |
| `tools/` | 原型建置腳本與可在 Node 執行的規則核心 |
| `templates/` | 新遊戲規格、新點子卡片範本 |

## 必須遵守

- **配方不准硬寫**：一律讀 `data/*.json`（經 `src/core/elements.ts`）。修改資料後，重跑全部已開發遊戲的批次驗證。
- **每款遊戲獨立**：各自的進入點、存檔鍵（`five.{gameKey}.v1`）、設定。共用的只有程式庫與資料。
- **每關都要可解**：隨機生成的關卡必須經由構造法、求解器或機器人驗證；推理類（星陣、平衡、歐拉、數織、尋火、村落）必須唯一解。方法見 `docs/05-content-generation.md`。
- **種子可重現**：生成器只能用共用的種子亂數（`src/core/rng.ts` 的 mulberry32），不得用 `Math.random()`。演算法改動時遞增該遊戲的 `generatorVersion`，並重建該遊戲的 `regression.json`。
- **命名**：中文名一律「五元＋兩字」；程式代號用 `data/games.json` 的 `key`（拼音）；元素 id 用英文（`sun`、`rain`…）。
- **不用他人素材**：不得沿用其他作品的角色、圖樣或專有術語。
- **待決事項不要自己決定**：平台、正式名稱、呈現方式、上線範圍、美術方向、商業模式（SA 第 9 節）。遇到時先停下來問。

## 常用指令

```bash
pnpm install
pnpm dev          # 開發伺服器
pnpm test         # Vitest：單元＋批次 300 關＋迴歸種子
pnpm typecheck    # tsc --noEmit
pnpm build        # 型別檢查＋打包（多頁面）
pnpm e2e          # Playwright（先 pnpm build）

# 打開任一原型（不需安裝）
start prototypes/18-zhuanpan/index.html   # Windows
```

## 每款遊戲的完成定義

- 實作 `GameModule` 介面（`src/core/game.ts`，對應 `docs/04-architecture.md` 第 3 節）
- 每個難度批次生成 300 關，驗證失敗 0 件（`spec.test.ts` 內建）
- 只靠「提示」能從頭解完每個難度（單元測試＋E2E 各覆蓋一次）
- 手機 360px、平板、桌機無破版；滑鼠、觸控、鍵盤都能操作
- 規格文件 `docs/games/NN-*.md` 的驗收清單全部打勾，並在「變更紀錄」寫下與原型的差異

## 新玩法

新點子寫進 `docs/09-ideation-backlog.md`（用 `templates/idea-card-template.md`），經評分通過才做原型，不要直接開工。
