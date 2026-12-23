# 五元益智解謎（Ecologic / Nature's Equation）

以「太陽、雨、森林、大地、海洋」五種自然元素為核心的益智解謎小遊戲合集，共 20 款**各自獨立**的小遊戲，共用同一套元素、配方與規則資料。

**線上玩：<https://galen-chu.github.io/EcologicNatureEquation/>**（GitHub Pages，CI 自動部署）

本 repo 包含兩個部分：

- **Dev Kit**（`docs/`、`data/`、`prototypes/`、`tools/`、`templates/`）：設計核心、系統分析（SA）、20 款遊戲規格與可直接用瀏覽器開啟的單檔 HTML 原型。規則有疑義時以原型的實際行為為準。
- **正式版**（`src/`、`pages/`）：TypeScript＋Vite 的正式實作，依 `docs/04-architecture.md` 開發，一款遊戲一個進入點。

> 待決事項已於 2026-12-23 全數定案（見 `docs/01-SA-system-analysis.md` 第 9 節）：Web 平台、名稱「五元益智解謎」、大廳選單呈現、全部 20 款上線、延續扁平元素色塊、免費開源（MIT）。

## 快速開始

```bash
pnpm install
pnpm dev        # 開發伺服器（首頁 http://localhost:5173/）
pnpm test       # 單元測試＋批次生成驗證（每難度 300 關）
pnpm e2e        # Playwright 瀏覽器實玩（需先 pnpm build）
pnpm build      # 型別檢查＋打包
```

開原型（不需安裝）：直接用瀏覽器打開 `prototypes/NN-名稱/index.html`。

## 正式版結構

```
src/
├─ core/          # 共用核心：elements（資料查詢）、rng、storage、input、game（介面）
│  └─ ui/         # ElementToken、Segmented、Shell、主題
├─ games/
│  └─ zhuanpan/   # 每款一個資料夾：rules / solver / generator / module / view / spec.test
└─ pages/         # 首頁
pages/            # 每款遊戲一個 HTML 進入點
e2e/              # Playwright 實玩測試
```

## 開發現況

- **20 款正式版全部完成上線（2026-12-23，階段 1-3 收尾）**：階段 1 共用核心＋轉盤；階段 2 合成、合流、尋火、復育、數織、推石；階段 3 矩陣、無盡、星陣、環陣、導流、獻祭、平衡、歐拉、水路、拼地、村落、引水、翻牌（`/pages/` 各自獨立進入點，首頁列表全數可玩）。
- **階段 4（2026-12-23）**：SA §9 待決事項定案；大廳升級（依類型分組＋各款進度徽章，讀 `five.{key}.v1` 存檔）；GitHub Pages 自動部署上線。音效與遊戲內容擴充為後續可選項。
- 每款皆通過：單元測試（生成/求解驗證＋批次＋迴歸種子）、Playwright 實玩 E2E、規格驗收清單（見 `docs/games/NN-*.md`）。
- 推石的高階批次（每關 BFS 約 2~5 秒）本機預設 60 關、CI 以 `FULL_BATCH=1` 跑 300 關。
- 後續見 `docs/07-roadmap.md`；可選優化項目的完整盤點見 `docs/10-improvement-backlog.md`（遊戲內容、平台呈現、測試基礎設施、repo 流程，含優先序建議）。

## 開發守則

見 `AGENTS.md` 與 `CLAUDE.md`：配方不硬寫（一律讀 `data/*.json`）、每關保證可解、種子可重現（mulberry32）、每款遊戲獨立存檔（`five.{gameKey}.v1`）、中文名「五元＋兩字」、不使用他人作品素材。

## 授權

MIT（見 [LICENSE](LICENSE)；2026-12-23 由產品負責人定案）。
