# tools

原型階段使用的建置腳本與共用程式，供移植時參考。

| 檔案 | 說明 |
|---|---|
| `page_shell_build.py` | 第 15～20 款原型共用的頁面外殼（色票、版面、元素資料、亂數與小工具），`build()` 會把遊戲的 HTML、CSS、JS 組成單檔頁面 |
| `make_g15.py` … `make_g20.py` | 第 15～20 款原型的完整原始碼與建置腳本（內含生成器、求解器、畫面） |
| `heliu_core.js` | 五元合流的規則核心（滑動、合成、收成、生成），可在 Node 直接 `require` 做模擬 |
| `gen_game_docs.py` | 產生 `docs/games/*.md`、`docs/03-game-catalog.md` 與 `data/games.json` 的腳本 |

注意：這些腳本裡的路徑是原型開發時的工作資料夾，使用前請改成自己的路徑。第 1～14 款的原始碼直接看 `prototypes/` 內的 HTML（邏輯都在檔案底部的 `<script>`）。
