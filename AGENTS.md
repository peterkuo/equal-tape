# equal-tape 專案規則

此為獨立的 GitHub Pages Web App（捲尺等距打孔尺 / Equal Tape）。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節，再依序閱讀本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（必先讀完第一、二層且絕不擅改真人原話與憲法）、`docs/RIGHTS.md`。無法存取共用庫時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。

- 每次施工先從共用庫執行 `node tools/audit.mjs changes equal-tape`（若已登記）與檢查工作區狀態；預設嚴格隔離不讀其他專案。
- 版本檔 `version.js` 嚴格保持 `const RELEASE = 'v001';`（小寫 `v` 加至少三位數字），畫面顯示 `v001 · Beta by TaiOne`（`by TaiOne` 純文字不可點擊、可選取）。
- 交付內容修改後執行 `node tools/prepare-preview.mjs` 重建 `offline.html`，並通過 `node --test tools/verify.mjs` 與 `webapp-kit` 的 `stability-lint.mjs`、`stability-smoke.mjs`。
- 本專案遵守 R053 分享動機二分：屬「帶參數／可分享結果的計算工具」，分享配置按鈕置於主頁低誤觸區，僅將尺寸參數編碼於網址片段 `#`，零上傳隱私。
- 公開目錄 `webApps` 同步優先使用投遞箱模式（`node tools/publish-app.mjs equal-tape --publish --queue`）。

## 本專案特有需求

- 核心輸入：牆面總寬、物件數量（1–24）、單件寬度（0＝純釘子／掛鉤）、留白規則（`equal` 邊距＝間距、`half` 邊距＝半間距、`custom` 自訂左右留白）、掛孔模式（`single` 單孔置中、`dual` 雙孔掛畫與孔距）。
- 幾何運算一律以 `mm` 為內部基準（`1 cm = 10 mm`、`1 in = 25.4 mm`），SVG 刻度與標籤採純向量零誤差繪製，支援 `0 →` / `← 0` 尺頭歸零方向與 `Fit / 2× / 3×` 橫向檢視。
- `tools/verify.mjs` 額外放行 `offline.html` 內 R042 的 `https://peterkuo.github.io/webApps/` 公開目錄連結與意見箱精確前綴 `https://peterkuo.github.io/webApps/feedback/`；其他任何外部 `href`/`src` 仍嚴格禁止。
- SVG 捲尺座標一律維持 `dir="ltr"`，確保阿拉伯文 RTL 下物理尺標數字不鏡像錯位。
