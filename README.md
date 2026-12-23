# 五元益智解謎（Ecologic / Nature's Equation）

以「太陽、雨、森林、大地、海洋」五種自然元素為核心的益智解謎小遊戲合集，共 20 款**各自獨立**的小遊戲，共用同一套元素、配方與規則資料。

本 repo 包含兩個部分：

- **Dev Kit**（`docs/`、`data/`、`prototypes/`、`tools/`、`templates/`）：設計核心、系統分析（SA）、20 款遊戲規格與可直接用瀏覽器開啟的單檔 HTML 原型。規則有疑義時以原型的實際行為為準。
- **正式版**（`src/`、`pages/`）：TypeScript＋Vite 的正式實作，依 `docs/04-architecture.md` 開發，一款遊戲一個進入點。

> 平台與命名等待決事項見 `docs/01-SA-system-analysis.md` 第 9 節；平台未定案前依文件預設走 Web（TypeScript＋Vite）。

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

- 階段 1（共用核心＋五元轉盤）與階段 2 第一批 6 款全部完成：**合成、合流、尋火、復育、數織、推石**，加上轉盤共 7 款；階段 3 進行中：**矩陣、無盡、星陣、環陣、導流、獻祭、平衡、歐拉、水路、拼地、村落**已完成，共 **18 款**正式版上線（`/pages/` 各自獨立進入點）。
- 每款皆通過：單元測試（生成/求解驗證＋批次＋迴歸種子）、Playwright 實玩 E2E、規格驗收清單（見 `docs/games/NN-*.md`）。
- 推石的高階批次（每關 BFS 約 2~5 秒）本機預設 60 關、CI 以 `FULL_BATCH=1` 跑 300 關。
- 後續階段見 `docs/07-roadmap.md`（階段 3：推理/佈陣/連線/其他各組；階段 4：整合呈現）。

## 開發守則

見 `AGENTS.md` 與 `CLAUDE.md`：配方不硬寫（一律讀 `data/*.json`）、每關保證可解、種子可重現（mulberry32）、每款遊戲獨立存檔（`five.{gameKey}.v1`）、中文名「五元＋兩字」、不使用他人作品素材。

## 授權

MIT（見 [LICENSE](LICENSE)；2026-12-23 由產品負責人定案）。
